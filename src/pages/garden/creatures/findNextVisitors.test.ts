import { describe, expect, it } from "vitest";
import type { AchievementDefinition, EarnedAchievement } from "@/services/achievementService";
import { findNextVisitors } from "./findNextVisitors";

function buildDefinition(overrides: Partial<AchievementDefinition>): AchievementDefinition {
  return {
    key: "hello_my_name_is",
    name: "First Plant",
    description: "Create your first plant.",
    gardenElement: "sprout",
    sortOrder: 1,
    isHidden: false,
    ...overrides,
  };
}

const firstPlant = buildDefinition({});
const firstSensor = buildDefinition({ key: "stalking_fern_legally", gardenElement: "sensor_mushroom", sortOrder: 2 });
const linked = buildDefinition({ key: "matchmaker_of_moisture", gardenElement: "vine_link", sortOrder: 3 });
const secret = buildDefinition({ key: "midnight_mulcher", gardenElement: "moon_mushroom", sortOrder: 4, isHidden: true });
const calibrated = buildDefinition({ key: "dirt_whisperer_initiate", gardenElement: "magnifier", sortOrder: 5 });
const alert = buildDefinition({ key: "plant_texted_back", gardenElement: "bell_flower", sortOrder: 6 });

function buildEarned(definition: AchievementDefinition): EarnedAchievement {
  return { ...definition, unlockedAt: "2026-12-01T00:00:00Z" };
}

describe("findNextVisitors", () => {
  it("returns the first three creatures not yet earned, in their order", () => {
    const next = findNextVisitors([alert, calibrated, linked, firstSensor, firstPlant], [buildEarned(firstPlant)]);
    expect(next.map((item) => item.key)).toEqual(["stalking_fern_legally", "matchmaker_of_moisture", "dirt_whisperer_initiate"]);
  });

  it("leaves out secret creatures", () => {
    const next = findNextVisitors([secret, alert], []);
    expect(next.map((item) => item.key)).toEqual(["plant_texted_back"]);
  });
});
