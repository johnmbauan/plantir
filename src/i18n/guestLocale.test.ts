import { afterEach, describe, expect, it, vi } from "vitest";
import {
  GUEST_LOCALE_STORAGE_KEY,
  readGuestLocale,
  writeGuestLocale,
} from "./guestLocale";

describe("guestLocale", () => {
  afterEach(() => {
    localStorage.removeItem(GUEST_LOCALE_STORAGE_KEY);
    vi.restoreAllMocks();
  });

  it.each([
    ["Italian", ["it-IT", "en-US"], "it"],
    ["English", ["en-GB", "it"], "en"],
    ["the first language Plantir speaks", ["fr-FR", "it", "en"], "it"],
    ["English when Plantir speaks none of them", ["fr-FR", "de"], "en"],
  ])("follows the browser on a first visit: %s", (_description, languages, expectedLocale) => {
    vi.spyOn(navigator, "languages", "get").mockReturnValue(languages);
    expect(readGuestLocale()).toBe(expectedLocale);
  });

  it("returns a stored English or Italian locale, whatever the browser prefers", () => {
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["it-IT"]);
    localStorage.setItem(GUEST_LOCALE_STORAGE_KEY, "en");
    expect(readGuestLocale()).toBe("en");

    localStorage.setItem(GUEST_LOCALE_STORAGE_KEY, "it");
    expect(readGuestLocale()).toBe("it");
  });

  it("follows the browser when the stored value is unknown", () => {
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["it-IT"]);
    localStorage.setItem(GUEST_LOCALE_STORAGE_KEY, "fr");
    expect(readGuestLocale()).toBe("it");
  });

  it("follows the browser when storage cannot be read", () => {
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["it-IT"]);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(readGuestLocale()).toBe("it");
  });

  it("persists the guest locale", () => {
    writeGuestLocale("en");
    expect(localStorage.getItem(GUEST_LOCALE_STORAGE_KEY)).toBe("en");
  });

  it("ignores write failures", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(() => writeGuestLocale("en")).not.toThrow();
  });
});
