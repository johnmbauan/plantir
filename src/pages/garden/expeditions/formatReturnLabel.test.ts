import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatReturnLabel } from "./formatReturnLabel";

/** Stands in for i18next, writing the three return labels in English. */
function t(key: string, options?: Record<string, unknown>): string {
  if (key === "garden.returnsToday") return `Back today at ${options?.time}`;
  if (key === "garden.returnsTomorrow") return `Back tomorrow at ${options?.time}`;
  if (key === "garden.returnsAt") return `Back by ${options?.time}`;
  return key;
}

describe("formatReturnLabel", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-06T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("uses today copy for a return later today", () => {
    const iso = "2026-10-06T16:00:00.000Z";
    const time = new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
    expect(formatReturnLabel(iso, "en", t)).toBe(`Back today at ${time}`);
  });

  it("uses tomorrow copy for a return the next calendar day", () => {
    const iso = "2026-10-07T09:00:00.000Z";
    const time = new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
    expect(formatReturnLabel(iso, "en", t)).toBe(`Back tomorrow at ${time}`);
  });

  it("uses a dated label, day first, for later days", () => {
    const iso = "2026-10-09T09:00:00.000Z";
    const day = new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    const time = new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
    expect(formatReturnLabel(iso, "en", t)).toBe(`Back by ${day}, ${time}`);
  });

  it("writes the time on the 24-hour clock in Italian", () => {
    const iso = "2026-10-06T16:00:00.000Z";
    const time = new Date(iso).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
    expect(formatReturnLabel(iso, "it", t)).toBe(`Back today at ${time}`);
  });
});
