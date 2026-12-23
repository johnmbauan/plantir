import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useTimeOfDay } from "./useTimeOfDay";

describe("useTimeOfDay", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts from the current hour and follows the clock", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 22, 17, 59, 30));
    const { result } = renderHook(() => useTimeOfDay());
    expect(result.current).toBe("day");

    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(result.current).toBe("dusk");
  });
});
