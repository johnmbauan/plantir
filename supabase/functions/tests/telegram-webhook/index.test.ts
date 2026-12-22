/**
 * Integration tests for the telegram-webhook edge function.
 *
 * Strategy: intercept Deno.serve, stub Deno.env.get, then mock globalThis.fetch per test to
 * stand in for the database and the Telegram API.
 */

import { afterAll, beforeAll, describe, it } from "jsr:@std/testing/bdd";
import { assertEquals, assertMatch } from "jsr:@std/assert";
import { stub } from "jsr:@std/testing/mock";
import { interceptServe, json, routedFetch, stubEnv, TEST_ENV, TEST_USER_ID } from "../utils/supabase_env.ts";
import type { EdgeHandler } from "../utils/supabase_env.ts";

const WEBHOOK_SECRET = "webhook-secret";
const testEnv: Record<string, string | undefined> = {
  ...TEST_ENV,
  TELEGRAM_BOT_TOKEN: "test-bot-token",
  TELEGRAM_WEBHOOK_SECRET: WEBHOOK_SECRET,
};

let handler: EdgeHandler;
let restoreEnv: () => void;

beforeAll(async () => {
  restoreEnv = stubEnv(testEnv);
  const intercept = interceptServe();
  await import("../../telegram-webhook/index.ts");
  intercept.restore();
  handler = intercept.getHandler();
});

afterAll(() => restoreEnv());

function telegramUpdate(text: string, { secret = WEBHOOK_SECRET, languageCode = "en" } = {}): Request {
  return new Request("https://edge.fn/telegram-webhook", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Telegram-Bot-Api-Secret-Token": secret },
    body: JSON.stringify({ update_id: 1, message: { text, chat: { id: -100777 }, from: { language_code: languageCode } } }),
  });
}

/** Records the bot's replies and every request the function makes to the database. */
function createRecorder() {
  const replies: string[] = [];
  const databaseCalls: { url: string; method: string; body: unknown }[] = [];
  async function recordDatabaseCall(req: Request) {
    databaseCalls.push({ url: decodeURIComponent(req.url), method: req.method, body: await req.json().catch(() => null) });
  }
  async function recordReply(req: Request) {
    replies.push((await req.json()).text);
    return json({ ok: true, result: {} });
  }
  return { replies, databaseCalls, recordDatabaseCall, recordReply };
}

describe("checks before reading the message", () => {
  it("refuses anything but POST", async () => {
    assertEquals((await handler(new Request("https://edge.fn/telegram-webhook"))).status, 405);
  });

  it("returns 500 without the webhook secret", async () => {
    const restore = stubEnv({ ...testEnv, TELEGRAM_WEBHOOK_SECRET: undefined });
    try {
      assertEquals((await handler(telegramUpdate("/start abc"))).status, 500);
    } finally {
      restore();
    }
  });

  it("returns 401 when the request does not carry Telegram's secret", async () => {
    assertEquals((await handler(telegramUpdate("/start abc", { secret: "wrong" }))).status, 401);
  });

  it("ignores a body that is not JSON", async () => {
    const res = await handler(
      new Request("https://edge.fn/telegram-webhook", {
        method: "POST",
        headers: { "X-Telegram-Bot-Api-Secret-Token": WEBHOOK_SECRET },
        body: "not json",
      }),
    );
    assertEquals(res.status, 200);
  });

  it("ignores messages that are not /start", async () => {
    const recorder = createRecorder();
    using _fetch = stub(globalThis, "fetch", routedFetch({ "/sendMessage": recorder.recordReply }));

    const res = await handler(telegramUpdate("hello"));

    assertEquals(res.status, 200);
    assertEquals(recorder.replies, []);
  });
});

describe("/start", () => {
  it("explains how to link the chat when /start has no code", async () => {
    const recorder = createRecorder();
    using _fetch = stub(globalThis, "fetch", routedFetch({ "/sendMessage": recorder.recordReply }));

    await handler(telegramUpdate("/start", { languageCode: "it" }));

    assertEquals(recorder.replies.length, 1);
    assertMatch(recorder.replies[0], /Collega Telegram/);
  });

  it("links the chat to the account that made the code and says so in the account's language", async () => {
    const recorder = createRecorder();
    using _fetch = stub(
      globalThis,
      "fetch",
      routedFetch({
        "rest/v1/telegram_link_tokens": async (req) => {
          await recorder.recordDatabaseCall(req);
          return json({ user_id: TEST_USER_ID });
        },
        "rest/v1/notification_settings": async (req) => {
          await recorder.recordDatabaseCall(req);
          return json({ locale: "it" });
        },
        "/sendMessage": recorder.recordReply,
      }),
    );

    const res = await handler(telegramUpdate("/start@PlantirBot 0123456789abcdef0123456789abcdef"));

    assertEquals(res.status, 200);
    const [claim, link] = recorder.databaseCalls;
    assertEquals(claim.method, "PATCH");
    assertMatch(claim.url, /token=eq\.0123456789abcdef0123456789abcdef/);
    assertMatch(claim.url, /used_at=is\.null/);
    assertMatch(claim.url, /expires_at=gt\./);
    assertEquals(link.method, "POST");
    assertMatch(link.url, /on_conflict=user_id/);
    assertEquals((link.body as Record<string, unknown>).telegram_chat_id, "-100777");
    assertEquals((link.body as Record<string, unknown>).user_id, TEST_USER_ID);
    assertEquals(recorder.replies.length, 1);
    assertMatch(recorder.replies[0], /^Collegato/);
  });

  it("logs a code that cannot be claimed and stays quiet", async () => {
    const recorder = createRecorder();
    using _fetch = stub(
      globalThis,
      "fetch",
      routedFetch({
        "rest/v1/telegram_link_tokens": () => new Response(null, { status: 406 }),
        "/sendMessage": recorder.recordReply,
      }),
    );
    using _error = stub(console, "error");

    const res = await handler(telegramUpdate("/start 0123456789abcdef0123456789abcdef"));

    assertEquals(res.status, 200);
    assertEquals(recorder.replies, []);
  });

  it("replies that the code expired when no unused code matches", async () => {
    const recorder = createRecorder();
    using _fetch = stub(
      globalThis,
      "fetch",
      routedFetch({
        "rest/v1/telegram_link_tokens": () => json(null),
        "/sendMessage": recorder.recordReply,
      }),
    );

    await handler(telegramUpdate("/start 0123456789abcdef0123456789abcdef"));

    assertEquals(recorder.replies.length, 1);
    assertMatch(recorder.replies[0], /expired or was already used/);
  });

  it("does not reply when the chat cannot be stored", async () => {
    const recorder = createRecorder();
    using _error = stub(console, "error");
    using _fetch = stub(
      globalThis,
      "fetch",
      routedFetch({
        "rest/v1/telegram_link_tokens": () => json({ user_id: TEST_USER_ID }),
        "rest/v1/notification_settings": () => json({ message: "write failed" }, 400),
        "/sendMessage": recorder.recordReply,
      }),
    );

    const res = await handler(telegramUpdate("/start 0123456789abcdef0123456789abcdef"));

    assertEquals(res.status, 200);
    assertEquals(recorder.replies, []);
  });
});
