import { describe, it, expect } from "vitest";
import {
  isPotDepthClass,
  POT_DEPTH_CLASSES,
  POT_DEPTH_BOOST_K,
} from "@/constants/potDepth";

describe("potDepth constants", () => {
  it("gives every class exactly one boost", () => {
    expect(Object.keys(POT_DEPTH_BOOST_K).sort()).toEqual([...POT_DEPTH_CLASSES].sort());
  });

  it("keeps cm ranges out of the class keys", () => {
    for (const key of POT_DEPTH_CLASSES) {
      expect(key).not.toMatch(/\d/);
    }
  });
});

describe("isPotDepthClass", () => {
  it("accepts known classes and rejects everything else", () => {
    expect(isPotDepthClass("large")).toBe(true);
    expect(isPotDepthClass("in_ground")).toBe(true);
    expect(isPotDepthClass(null)).toBe(false);
    expect(isPotDepthClass(undefined)).toBe(false);
    expect(isPotDepthClass("")).toBe(false);
    expect(isPotDepthClass("pot_40_60")).toBe(false);
  });
});
