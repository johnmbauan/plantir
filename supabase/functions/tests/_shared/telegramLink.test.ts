import { describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import { getTelegramLinkTexts } from "../../_shared/telegramLink.ts";

describe("getTelegramLinkTexts", () => {
  it("has every message in both languages", () => {
    const keys = Object.keys(getTelegramLinkTexts("en")).sort();
    assertEquals(Object.keys(getTelegramLinkTexts("it")).sort(), keys);
    assertEquals(keys, ["codeExpired", "connected", "startWithoutCode", "testMessage"]);
  });
});
