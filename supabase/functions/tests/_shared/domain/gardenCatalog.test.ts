import { describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import {
  BOND_LEVEL_THRESHOLDS,
  CREATURE_TALENT_NAMES,
  EXPEDITION_DESTINATIONS,
  FIRST_OUTING_ID,
  getAvailableDestinations,
  getBondLevel,
  getBondProgress,
  getCreatureTalents,
  getDestination,
  getExpeditionReturnTime,
  getGardenTierId,
  TALENTS_BY_CREATURE,
} from "../../../_shared/domain/gardenCatalog.ts";

describe("getBondLevel", () => {
  it("maps each threshold onto a level", () => {
    assertEquals(getBondLevel(0), 1);
    assertEquals(getBondLevel(19), 1);
    assertEquals(getBondLevel(BOND_LEVEL_THRESHOLDS[1]), 2);
    assertEquals(getBondLevel(BOND_LEVEL_THRESHOLDS[2]), 3);
    assertEquals(getBondLevel(BOND_LEVEL_THRESHOLDS[3]), 4);
    assertEquals(getBondLevel(BOND_LEVEL_THRESHOLDS[4]), 5);
  });
});

describe("getBondProgress", () => {
  it("measures progress toward the next level", () => {
    assertEquals(getBondProgress(10), { current: 0, next: 20, progress: 0.5 });
  });

  it("reports full progress and no next level at the top", () => {
    assertEquals(getBondProgress(400), { current: 400, next: null, progress: 1 });
  });
});

describe("creature talents", () => {
  it("gives every creature at least one talent", () => {
    for (const key of Object.keys(TALENTS_BY_CREATURE)) {
      assertEquals(getCreatureTalents(key).length > 0, true, key);
    }
  });

  it("puts the main talent first and keeps the second one", () => {
    assertEquals(getCreatureTalents("hydration_hero"), ["recovery", "plantKnowledge"]);
    assertEquals(getCreatureTalents("hello_my_name_is"), ["curiosity"]);
  });

  it("gives no talents to an unknown creature", () => {
    assertEquals(getCreatureTalents("missing"), []);
  });

  it("uses every talent at least once", () => {
    const used = new Set(Object.values(TALENTS_BY_CREATURE).flat());
    assertEquals([...CREATURE_TALENT_NAMES].sort(), [...used].sort());
  });
});

describe("destinations", () => {
  it("finds destinations by id and returns undefined when missing", () => {
    assertEquals(getDestination(FIRST_OUTING_ID)?.instant, true);
    assertEquals(getDestination("missing"), undefined);
    assertEquals(EXPEDITION_DESTINATIONS.length >= 3, true);
  });

  it("offers destinations only once enough creatures are unlocked", () => {
    assertEquals(getAvailableDestinations(2), []);
    const available = getAvailableDestinations(3).map((destination) => destination.id);
    assertEquals(available.includes(FIRST_OUTING_ID), true);
    assertEquals(available.length, EXPEDITION_DESTINATIONS.length);
  });
});

describe("getExpeditionReturnTime", () => {
  it("returns the start time for instant expeditions", () => {
    const from = new Date("2026-10-06T12:01:00.000Z");
    assertEquals(getExpeditionReturnTime(from, 0), from);
  });

  it("rounds odd UTC minutes up to an even minute", () => {
    const from = new Date("2026-10-06T12:01:30.000Z");
    const rounded = getExpeditionReturnTime(from, 8);
    assertEquals(rounded.getUTCMinutes() % 2, 0);
    assertEquals(rounded.getUTCSeconds(), 0);
  });

  it("keeps even UTC minutes unchanged", () => {
    const from = new Date("2026-10-06T12:00:00.000Z");
    const rounded = getExpeditionReturnTime(from, 8);
    assertEquals(rounded.getUTCMinutes(), 0);
  });
});

describe("getGardenTierId", () => {
  it("returns sanctuary tiers from unlock counts", () => {
    assertEquals(getGardenTierId(0), 0);
    assertEquals(getGardenTierId(1), 1);
    assertEquals(getGardenTierId(4), 1);
    assertEquals(getGardenTierId(5), 2);
    assertEquals(getGardenTierId(9), 3);
    assertEquals(getGardenTierId(13), 4);
    assertEquals(getGardenTierId(21), 4);
  });
});
