import { describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import { getAccountLocale } from "../../_shared/locale.ts";

describe("getAccountLocale", () => {
  it("writes in English for English accounts and Telegram language codes", () => {
    assertEquals(getAccountLocale("en"), "en");
    assertEquals(getAccountLocale("en-GB"), "en");
    assertEquals(getAccountLocale("EN"), "en");
  });

  it("writes in Italian otherwise, the database default", () => {
    assertEquals(getAccountLocale("it"), "it");
    assertEquals(getAccountLocale("de"), "it");
    assertEquals(getAccountLocale(null), "it");
    assertEquals(getAccountLocale(undefined), "it");
  });
});
