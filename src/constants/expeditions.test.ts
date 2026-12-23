import { describe, expect, it } from "vitest";
import {
  availableDestinations,
  bondLevelFromPoints,
  FIRST_OUTING_ID,
  pointsToNextLevel,
} from "./expeditions";

describe("expeditions catalog", () => {
  it("maps bond points onto five levels", () => {
    expect(bondLevelFromPoints(0)).toBe(1);
    expect(bondLevelFromPoints(19)).toBe(1);
    expect(bondLevelFromPoints(20)).toBe(2);
    expect(bondLevelFromPoints(80)).toBe(3);
    expect(bondLevelFromPoints(200)).toBe(4);
    expect(bondLevelFromPoints(400)).toBe(5);
  });

  it("computes progress toward the next level", () => {
    expect(pointsToNextLevel(10)).toEqual({ current: 0, next: 20, progress: 0.5 });
    expect(pointsToNextLevel(400).next).toBeNull();
    expect(pointsToNextLevel(400).progress).toBe(1);
  });

  it("filters destinations by unlocked creature count", () => {
    expect(availableDestinations(2)).toEqual([]);
    expect(availableDestinations(3).map((item) => item.id)).toContain(FIRST_OUTING_ID);
    expect(availableDestinations(3).length).toBe(3);
  });
});
