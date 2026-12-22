/**
 * Integration tests for the telegram-connect edge function.
 *
 * Strategy: intercept Deno.serve, stub Deno.env.get, then mock globalThis.fetch per test to
 * stand in for Supabase auth, the database and the Telegram API.
 */

import { afterAll, beforeAll, describe, it } from "jsr:@std/testing/bdd";
import { assertEquals, assertMatch } from "jsr:@std/assert";
import { stub } from "jsr:@std/testing/mock";
import {
  authFail,
  authOk,
  interceptServe,
  json,
  routedFetch,
  stubEnv,
  TEST_AUTH_HEADER,
  TEST_ENV,
  TEST_USER_ID,
} from "../utils/supabase_env.ts";
import type { EdgeHandler } from "../utils/supabase_env.ts";

const testEnv: Record<string, string | undefined> = { ...TEST_ENV, TELEGRAM_BOT_TOKEN: "test-bot-token" };

let handler: EdgeHandler;
let restoreEnv: () => void;

beforeAll(async () => {
  restoreEnv = stubEnv(testEnv);
  const intercept = interceptServe();
  await import("../../telegram-connect/index.ts");
  intercept.restore();
  handler = intercept.getHandler();
});

afterAll(() => restoreEnv());

function connectRequest(body: unknown, auth: string | null = TEST_AUTH_HEADER): Request {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (auth) headers.Authorization = auth;
  return new Request("https://edge.fn/telegram-connect", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("method handling", () => {
  it("answers the browser's OPTIONS check with CORS headers", async () => {
    const res = await handler(new Request("https://edge.fn/telegram-connect", { method: "OPTIONS" }));
    assertEquals(res.status, 204);
    assertEquals(res.headers.get("Access-Control-Allow-Methods"), "POST, OPTIONS");
  });

  it("refuses GET", async () => {
    const res = await handler(new Request("https://edge.fn/telegram-connect", { method: "GET" }));
    assertEquals(res.status, 405);
  });
});

describe("environment and sign-in", () => {
  it("returns 500 without the Supabase keys", async () => {
    const restore = stubEnv({ ...testEnv, SUPABASE_SERVICE_ROLE_KEY: undefined });
    try {
      assertEquals((await handler(connectRequest({ action: "createLink" }))).status, 500);
    } finally {
      restore();
    }
  });

  it("returns 500 without the bot token", async () => {
    const restore = stubEnv({ ...testEnv, TELEGRAM_BOT_TOKEN: undefined });
    try {
      assertEquals((await handler(connectRequest({ action: "createLink" }))).status, 500);
    } finally {
      restore();
    }
  });

  it("returns 401 without a sign-in token", async () => {
    assertEquals((await handler(connectRequest({ action: "createLink" }, null))).status, 401);
  });

  it("returns 401 for an invalid sign-in token", async () => {
    using _fetch = stub(globalThis, "fetch", routedFetch({ "/auth/v1/user": () => authFail() }));
    assertEquals((await handler(connectRequest({ action: "createLink" }, "Bearer bad"))).status, 401);
  });

  it("returns 400 for a body that is not JSON", async () => {
    using _fetch = stub(globalThis, "fetch", routedFetch({ "/auth/v1/user": () => authOk() }));
    assertEquals((await handler(connectRequest("not json"))).status, 400);
  });

  it("returns 400 for an unknown action", async () => {
    using _fetch = stub(globalThis, "fetch", routedFetch({ "/auth/v1/user": () => authOk() }));
    assertEquals((await handler(connectRequest({ action: "dance" }))).status, 400);
  });
});

describe("createLink", () => {
  it("stores a code for the account and returns links to the bot that carry it", async () => {
    let storedRow: Record<string, unknown> = {};
    using _fetch = stub(
      globalThis,
      "fetch",
      routedFetch({
        "/auth/v1/user": () => authOk(),
        "/getMe": () => json({ ok: true, result: { username: "PlantirBot" } }),
        "rest/v1/telegram_link_tokens": async (req) => {
          storedRow = await req.json();
          return json([], 201);
        },
      }),
    );

    const res = await handler(connectRequest({ action: "createLink" }));
    const body = await res.json();

    assertEquals(res.status, 200);
    assertEquals(storedRow.user_id, TEST_USER_ID);
    assertMatch(String(storedRow.token), /^[0-9a-f]{32}$/);
    assertEquals(body.chatUrl, `https://t.me/PlantirBot?start=${storedRow.token}`);
    assertEquals(body.groupUrl, `https://t.me/PlantirBot?startgroup=${storedRow.token}`);
    assertEquals(body.expiresAt, storedRow.expires_at);
  });

  it("returns 502 when Telegram does not say the bot's name", async () => {
    using _fetch = stub(
      globalThis,
      "fetch",
      routedFetch({
        "/auth/v1/user": () => authOk(),
        "/getMe": () => json({ ok: false, description: "Unauthorized" }),
      }),
    );
    const res = await handler(connectRequest({ action: "createLink" }));
    assertEquals(res.status, 502);
    assertEquals((await res.json()).error, "telegram_error");
  });

  it("returns 500 when the code cannot be stored", async () => {
    using _fetch = stub(
      globalThis,
      "fetch",
      routedFetch({
        "/auth/v1/user": () => authOk(),
        "/getMe": () => json({ ok: true, result: { username: "PlantirBot" } }),
        "rest/v1/telegram_link_tokens": () => json({ message: "insert failed" }, 400),
      }),
    );
    assertEquals((await handler(connectRequest({ action: "createLink" }))).status, 500);
  });
});

describe("sendTest", () => {
  it("sends a test message in the account's language to the linked chat", async () => {
    let sentBody: Record<string, unknown> = {};
    using _fetch = stub(
      globalThis,
      "fetch",
      routedFetch({
        "/auth/v1/user": () => authOk(),
        "rest/v1/notification_settings": () => json({ telegram_chat_id: "4242", locale: "en" }),
        "/sendMessage": async (req) => {
          sentBody = await req.json();
          return json({ ok: true, result: {} });
        },
      }),
    );

    const res = await handler(connectRequest({ action: "sendTest" }));

    assertEquals(res.status, 200);
    assertEquals(await res.json(), { sent: true });
    assertEquals(sentBody.chat_id, "4242");
    assertMatch(String(sentBody.text), /This is a test from Plantir/);
  });

  it("returns 409 when no chat is linked", async () => {
    using _fetch = stub(
      globalThis,
      "fetch",
      routedFetch({
        "/auth/v1/user": () => authOk(),
        "rest/v1/notification_settings": () => json({ telegram_chat_id: "", locale: "it" }),
      }),
    );
    const res = await handler(connectRequest({ action: "sendTest" }));
    assertEquals(res.status, 409);
    assertEquals((await res.json()).error, "not_connected");
  });

  it("returns 502 when Telegram refuses the message", async () => {
    using _error = stub(console, "error");
    using _fetch = stub(
      globalThis,
      "fetch",
      routedFetch({
        "/auth/v1/user": () => authOk(),
        "rest/v1/notification_settings": () => json({ telegram_chat_id: "4242", locale: "it" }),
        "/sendMessage": () => json({ ok: false, description: "bot was blocked by the user" }),
      }),
    );
    assertEquals((await handler(connectRequest({ action: "sendTest" }))).status, 502);
  });

  it("returns 500 when the settings cannot be read", async () => {
    using _fetch = stub(
      globalThis,
      "fetch",
      routedFetch({
        "/auth/v1/user": () => authOk(),
        "rest/v1/notification_settings": () => json({ message: "read failed" }, 400),
      }),
    );
    assertEquals((await handler(connectRequest({ action: "sendTest" }))).status, 500);
  });
});
