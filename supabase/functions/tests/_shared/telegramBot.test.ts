import { describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import { assertSpyCall, assertSpyCalls, stub } from "jsr:@std/testing/mock";
import { callTelegramBotApi, sendTelegramPhoto, sendTelegramText } from "../../_shared/telegramBot.ts";
import { json } from "../utils/supabase_env.ts";

const BOT_TOKEN = "test-bot-token-123";
const CHAT_ID = "987654321";

describe("callTelegramBotApi", () => {
  it("posts the parameters as JSON to the method's endpoint and returns the answer", async () => {
    using fetchStub = stub(globalThis, "fetch", async () => json({ ok: true, result: { username: "PlantirBot" } }));
    const answer = await callTelegramBotApi<{ username: string }>(BOT_TOKEN, "getMe", {});
    assertEquals(answer, { ok: true, result: { username: "PlantirBot" } });
    assertSpyCall(fetchStub, 0, {
      args: [
        `https://api.telegram.org/bot${BOT_TOKEN}/getMe`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
      ],
    });
  });

  it("treats an answer that is not JSON as a refusal", async () => {
    using _fetch = stub(globalThis, "fetch", () => Promise.resolve(new Response("Bad gateway", { status: 502 })));
    assertEquals(await callTelegramBotApi(BOT_TOKEN, "getMe", {}), { ok: false });
  });
});

describe("sendTelegramText", () => {
  it("sends the text to the sendMessage endpoint and reports success", async () => {
    using fetchStub = stub(globalThis, "fetch", async () => json({ ok: true }));
    assertEquals(await sendTelegramText(BOT_TOKEN, CHAT_ID, "test message"), true);
    assertSpyCalls(fetchStub, 1);
    assertSpyCall(fetchStub, 0, {
      args: [
        `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: CHAT_ID, text: "test message" }),
        },
      ],
    });
  });

  it("logs a refusal and reports failure without throwing", async () => {
    using _fetch = stub(globalThis, "fetch", async () => json({ ok: false, description: "Forbidden" }));
    using errorStub = stub(console, "error", () => {});
    assertEquals(await sendTelegramText(BOT_TOKEN, CHAT_ID, "msg"), false);
    assertSpyCall(errorStub, 0, { args: ["Telegram sendMessage error:", "Forbidden"] });
  });
});

describe("sendTelegramPhoto", () => {
  it("sends the photo and caption to the sendPhoto endpoint and reports success", async () => {
    using fetchStub = stub(globalThis, "fetch", async () => json({ ok: true }));
    assertEquals(await sendTelegramPhoto(BOT_TOKEN, CHAT_ID, "https://img.example/p.jpg", "caption"), true);
    assertSpyCall(fetchStub, 0, {
      args: [
        `https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: CHAT_ID, photo: "https://img.example/p.jpg", caption: "caption" }),
        },
      ],
    });
  });

  it("logs a refusal and reports failure without throwing", async () => {
    using _fetch = stub(globalThis, "fetch", async () => json({ ok: false, description: "Bad Request" }));
    using errorStub = stub(console, "error", () => {});
    assertEquals(await sendTelegramPhoto(BOT_TOKEN, CHAT_ID, "https://img.example/p.jpg", "caption"), false);
    assertSpyCall(errorStub, 0, { args: ["Telegram sendPhoto error:", "Bad Request"] });
  });
});
