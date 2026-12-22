import { describe, expect, it } from "vitest";
import { getGardenBackdrop, getTimeOfDay } from "./gardenBackdrop";

function atHour(hour: number): Date {
  return new Date(2026, 11, 22, hour, 30);
}

describe("getTimeOfDay", () => {
  it("names the part of the day from the hour", () => {
    expect(getTimeOfDay(atHour(4))).toBe("night");
    expect(getTimeOfDay(atHour(5))).toBe("dawn");
    expect(getTimeOfDay(atHour(8))).toBe("day");
    expect(getTimeOfDay(atHour(17))).toBe("day");
    expect(getTimeOfDay(atHour(18))).toBe("dusk");
    expect(getTimeOfDay(atHour(21))).toBe("night");
  });
});

describe("getGardenBackdrop", () => {
  it("gets a different painting for each stage and part of the day", () => {
    expect(getGardenBackdrop("garden", "day")).not.toBe(getGardenBackdrop("garden", "night"));
    expect(getGardenBackdrop("soil", "day")).not.toBe(getGardenBackdrop("forest", "day"));
  });
});
