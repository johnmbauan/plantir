import { describe, it } from "jsr:@std/testing/bdd";
import { assert, assertEquals } from "jsr:@std/assert";
import {
  BATTERY_RECHARGE_THRESHOLD,
  getEffectiveHumidity,
  isBatteryRechargeNeeded,
  isPotDepthClass,
  isReadingOffline,
  isWateringNeeded,
  OFFLINE_SLEEP_MULTIPLIER,
  POT_DEPTH_BOOST_K,
  POT_DEPTH_CLASSES,
} from "../../../_shared/domain/plantHealth.ts";

describe("pot depth classes", () => {
  it("gives every class exactly one boost", () => {
    assertEquals(Object.keys(POT_DEPTH_BOOST_K).sort(), [...POT_DEPTH_CLASSES].sort());
  });

  it("keeps cm ranges out of the class keys", () => {
    for (const key of POT_DEPTH_CLASSES) {
      assert(!/\d/.test(key), `${key} holds a digit`);
    }
  });
});

describe("isPotDepthClass", () => {
  it("accepts known classes and rejects everything else", () => {
    assertEquals(isPotDepthClass("large"), true);
    assertEquals(isPotDepthClass("in_ground"), true);
    assertEquals(isPotDepthClass(null), false);
    assertEquals(isPotDepthClass(undefined), false);
    assertEquals(isPotDepthClass(""), false);
    assertEquals(isPotDepthClass("pot_40_60"), false);
  });
});

describe("getEffectiveHumidity", () => {
  it("returns the reading unchanged when the pot depth is missing or unknown", () => {
    assertEquals(getEffectiveHumidity(15, null), 15);
    assertEquals(getEffectiveHumidity(15, undefined), 15);
    assertEquals(getEffectiveHumidity(15, "not_a_class"), 15);
  });

  it("returns the reading unchanged for compact pots", () => {
    assertEquals(getEffectiveHumidity(0, "compact"), 0);
    assertEquals(getEffectiveHumidity(15, "compact"), 15);
    assertEquals(getEffectiveHumidity(100, "compact"), 100);
  });

  it("maps 0 to 0 and 100 to 100 for deep pots", () => {
    assertEquals(getEffectiveHumidity(0, "large"), 0);
    assertEquals(getEffectiveHumidity(100, "large"), 100);
    assertEquals(getEffectiveHumidity(0, "deep"), 0);
    assertEquals(getEffectiveHumidity(100, "deep"), 100);
  });

  it("applies the large-class boost examples", () => {
    assertEquals(getEffectiveHumidity(5, "large"), 8);
    assertEquals(getEffectiveHumidity(15, "large"), 24);
    assertEquals(getEffectiveHumidity(50, "large"), 68);
  });

  it("applies the deep and in_ground sample mappings", () => {
    assertEquals(getEffectiveHumidity(15, "deep"), 28);
    assertEquals(getEffectiveHumidity(50, "deep"), 75);
    assertEquals(getEffectiveHumidity(50, "in_ground"), 54);
  });

  it("shrinks the boost near zero compared with mid-range", () => {
    const nearZeroDelta = getEffectiveHumidity(5, "deep") - 5;
    const midDelta = getEffectiveHumidity(50, "deep") - 50;
    assert(nearZeroDelta < midDelta);
  });

  it("clamps out-of-range raw values", () => {
    assertEquals(getEffectiveHumidity(-10, "large"), 0);
    assertEquals(getEffectiveHumidity(150, "large"), 100);
  });
});

describe("isReadingOffline", () => {
  const nowMs = Date.parse("2026-12-01T12:00:00.000Z");
  const sleepDurationSeconds = 3600;
  const allowedAgeMs = sleepDurationSeconds * OFFLINE_SLEEP_MULTIPLIER * 1000;

  it("counts a sensor that never reported as offline", () => {
    assertEquals(isReadingOffline(null, sleepDurationSeconds, nowMs), true);
  });

  it("keeps a reading exactly at the allowed age online", () => {
    const measuredAt = new Date(nowMs - allowedAgeMs).toISOString();
    assertEquals(isReadingOffline(measuredAt, sleepDurationSeconds, nowMs), false);
  });

  it("counts a reading older than the allowed age as offline", () => {
    const measuredAt = new Date(nowMs - allowedAgeMs - 1).toISOString();
    assertEquals(isReadingOffline(measuredAt, sleepDurationSeconds, nowMs), true);
  });
});

describe("isWateringNeeded", () => {
  it("needs water only strictly below the threshold", () => {
    assertEquals(isWateringNeeded(29, 30), true);
    assertEquals(isWateringNeeded(30, 30), false);
    assertEquals(isWateringNeeded(31, 30), false);
  });
});

describe("isBatteryRechargeNeeded", () => {
  it("needs a recharge only strictly below the threshold", () => {
    assertEquals(isBatteryRechargeNeeded(BATTERY_RECHARGE_THRESHOLD - 1), true);
    assertEquals(isBatteryRechargeNeeded(BATTERY_RECHARGE_THRESHOLD), false);
  });
});
