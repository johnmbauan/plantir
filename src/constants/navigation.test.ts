import { describe, expect, it } from "vitest";
import i18n from "@/i18n";
import { getNavigationPlaces } from "./navigation";

describe("getNavigationPlaces", () => {
  it("lists the dashboard, Plants Center and Garden in that order", () => {
    expect(getNavigationPlaces(false).map((place) => place.path)).toEqual([
      "/dashboard",
      "/plants-center",
      "/garden",
    ]);
  });

  it("adds Admin at the end for administrators", () => {
    expect(getNavigationPlaces(true).map((place) => place.path)).toEqual([
      ...getNavigationPlaces(false).map((place) => place.path),
      "/admin",
    ]);
  });

  it.each(["en", "it"])("has a name for every place in %s", (language) => {
    for (const place of getNavigationPlaces(true)) {
      expect(i18n.exists(place.labelKey, { lng: language, fallbackLng: [] })).toBe(true);
    }
  });
});
