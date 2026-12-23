import { describe, expect, expectTypeOf, it } from "vitest";
import type { CreatureKey } from "@domain/gardenCatalog";
import { GARDEN_TIERS, getGardenTier, type AchievementKey } from "./achievements";

describe("achievement keys", () => {
  it("match the creature keys of the shared garden catalogue", () => {
    expectTypeOf<AchievementKey>().toEqualTypeOf<CreatureKey>();
  });
});

describe("GARDEN_TIERS", () => {
  it("covers every creature count without gaps or overlaps", () => {
    for (let index = 1; index < GARDEN_TIERS.length; index++) {
      expect(GARDEN_TIERS[index].minUnlocks).toBe((GARDEN_TIERS[index - 1].maxUnlocks ?? -1) + 1);
    }
    expect(GARDEN_TIERS[GARDEN_TIERS.length - 1].maxUnlocks).toBeNull();
  });
});

describe("getGardenTier", () => {
  it("gives the tier the shared rule picks for a creature count", () => {
    expect(getGardenTier(0).id).toBe(0);
    expect(getGardenTier(4).id).toBe(1);
    expect(getGardenTier(5).nameKey).toBe("garden.tiers.greenfingers.name");
    expect(getGardenTier(21).id).toBe(4);
  });
});
