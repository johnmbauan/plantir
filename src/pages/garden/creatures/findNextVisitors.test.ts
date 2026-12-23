import { describe, expect, it } from "vitest";
import type { AchievementDefinition, EarnedAchievement } from "@/services/achievementService";
import { findNextVisitors } from "./findNextVisitors";

function buildDefinition(overrides: Partial<AchievementDefinition>): AchievementDefinition {
  return {
    key: "hello_my_name_is",
    name: "First Plant",
    description: "Create your first plant.",
    garden_element: "sprout",
    sort_order: 1,
    is_hidden: false,
    ...overrides,
  };
}

const firstPlant = buildDefinition({});
const firstSensor = buildDefinition({ key: "stalking_fern_legally", garden_element: "sensor_mushroom", sort_order: 2 });
const linked = buildDefinition({ key: "matchmaker_of_moisture", garden_element: "vine_link", sort_order: 3 });
const secret = buildDefinition({ key: "midnight_mulcher", garden_element: "moon_mushroom", sort_order: 4, is_hidden: true });
const calibrated = buildDefinition({ key: "dirt_whisperer_initiate", garden_element: "magnifier", sort_order: 5 });
const alert = buildDefinition({ key: "plant_texted_back", garden_element: "bell_flower", sort_order: 6 });

function buildEarned(definition: AchievementDefinition): EarnedAchievement {
  return { ...definition, unlocked_at: "2026-12-01T00:00:00Z" };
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
