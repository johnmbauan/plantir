import { describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import { stub } from "jsr:@std/testing/mock";
import { json } from "../utils/supabase_env.ts";
import { getTelegramLinkLocale, getTelegramLinkTexts, sendTelegramText } from "../../_shared/telegramLink.ts";

describe("getTelegramLinkLocale", () => {
  it("writes in English for English accounts and Telegram language codes", () => {
    assertEquals(getTelegramLinkLocale("en"), "en");
    assertEquals(getTelegramLinkLocale("en-GB"), "en");
  });

  it("writes in Italian otherwise, as alerts do", () => {
    assertEquals(getTelegramLinkLocale("it"), "it");
    assertEquals(getTelegramLinkLocale("de"), "it");
    assertEquals(getTelegramLinkLocale(null), "it");
    assertEquals(getTelegramLinkLocale(undefined), "it");
  });
});

describe("getTelegramLinkTexts", () => {
  it("has every message in both languages", () => {
    const keys = Object.keys(getTelegramLinkTexts("en")).sort();
    assertEquals(Object.keys(getTelegramLinkTexts("it")).sort(), keys);
    assertEquals(keys, ["codeExpired", "connected", "startWithoutCode", "testMessage"]);
  });
});

describe("sendTelegramText", () => {
  it("sends the text to the chat and reports success", async () => {
    let sentBody: Record<string, unknown> = {};
    using _fetch = stub(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
      const req = input instanceof Request ? input : new Request(input.toString(), init);
      assertEquals(req.url, "https://api.telegram.org/botbot-token/sendMessage");
      sentBody = await req.json();
      return json({ ok: true, result: {} });
    });

    assertEquals(await sendTelegramText("bot-token", "42", "Hello"), true);
    assertEquals(sentBody, { chat_id: "42", text: "Hello" });
  });

  it("reports failure when Telegram refuses the message", async () => {
    using _fetch = stub(globalThis, "fetch", () => Promise.resolve(json({ ok: false, description: "chat not found" })));
    using _error = stub(console, "error");

    assertEquals(await sendTelegramText("bot-token", "42", "Hello"), false);
  });

  it("reports failure when Telegram does not answer with JSON", async () => {
    using _fetch = stub(globalThis, "fetch", () => Promise.resolve(new Response("Bad gateway", { status: 502 })));
    using _error = stub(console, "error");

    assertEquals(await sendTelegramText("bot-token", "42", "Hello"), false);
  });
});
