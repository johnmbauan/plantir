import { describe, it } from "jsr:@std/testing/bdd";
import { assert, assertEquals } from "jsr:@std/assert";
import {
  CLIENT_EVENT_BADGES,
  HEALTHY_STREAK_BADGES,
  getAlertWaitMs,
  getJoinedHumidityConfig,
  isComebackWatering,
  isProfileComplete,
  isQuickWatering,
} from "../../_shared/badgeRules.ts";
import { ALLOWED_CLIENT_EVENTS } from "../../_shared/domain/clientEvents.ts";

const HOUR_MS = 60 * 60 * 1000;

describe("getAlertWaitMs", () => {
  it("gets the time from the alert to its resolution", () => {
    assertEquals(
      getAlertWaitMs({ created_at: "2026-01-01T00:00:00Z", resolved_at: "2026-01-02T00:00:00Z" }),
      24 * HOUR_MS,
    );
  });

  it("gives null when either time is missing", () => {
    assertEquals(getAlertWaitMs({ created_at: null, resolved_at: "2026-01-02T00:00:00Z" }), null);
    assertEquals(getAlertWaitMs({ created_at: "2026-01-01T00:00:00Z", resolved_at: null }), null);
  });
});

describe("isQuickWatering", () => {
  it("accepts waits from zero up to and including 48 hours", () => {
    assert(isQuickWatering(0));
    assert(isQuickWatering(48 * HOUR_MS));
  });

  it("refuses longer waits and waits that end before the alert", () => {
    assert(!isQuickWatering(48 * HOUR_MS + 1));
    assert(!isQuickWatering(-1));
  });
});

describe("isComebackWatering", () => {
  it("accepts waits of three days or more", () => {
    assert(isComebackWatering(72 * HOUR_MS));
    assert(!isComebackWatering(72 * HOUR_MS - 1));
  });
});

describe("isProfileComplete", () => {
  it("needs a nickname that is not blank and a photo", () => {
    assert(isProfileComplete({ nickname: "Ada", avatar_url: "https://img" }));
    assert(!isProfileComplete({ nickname: "   ", avatar_url: "https://img" }));
    assert(!isProfileComplete({ nickname: "Ada", avatar_url: null }));
    assert(!isProfileComplete(null));
  });
});

describe("getJoinedHumidityConfig", () => {
  it("accepts the join as one object or as a list of one", () => {
    const config = { calibrated_at: "2026-01-01T00:00:00Z" };
    assertEquals(getJoinedHumidityConfig(config), config);
    assertEquals(getJoinedHumidityConfig([config]), config);
  });

  it("gives null for a missing or empty join", () => {
    assertEquals(getJoinedHumidityConfig(null), null);
    assertEquals(getJoinedHumidityConfig([]), null);
  });
});

describe("badge lists", () => {
  it("gives each allowed client event exactly one badge", () => {
    assertEquals(
      CLIENT_EVENT_BADGES.map((badge) => badge.eventKey).sort(),
      [...ALLOWED_CLIENT_EVENTS].sort(),
    );
  });

  it("lists the streak badges from the shortest streak to the longest", () => {
    const days = HEALTHY_STREAK_BADGES.map((badge) => badge.minStreakDays);
    assertEquals(days, [...days].sort((a, b) => a - b));
  });
});
