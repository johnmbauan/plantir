import { describe, expect, it } from "vitest";
import { renderWithProviders, screen, within } from "@/test/render";
import type { AchievementDefinition, EarnedAchievement } from "@/services/achievementService";
import GardenNextVisitors from "./GardenNextVisitors";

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

function buildEarned(definition: AchievementDefinition): EarnedAchievement {
  return { ...definition, unlockedAt: "2026-12-01T00:00:00Z" };
}

describe("GardenNextVisitors", () => {
  it("shows each next creature with what brings it", () => {
    renderWithProviders(<GardenNextVisitors allDefinitions={[firstPlant, firstSensor, linked, calibrated]} earned={[]} />);

    const section = screen.getByRole("region", { name: "Who might visit next" });
    const cards = within(section).getAllByRole("listitem");
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveTextContent("Create your first plant.");
  });

  it("shows nothing once every creature that can visit lives in the Garden", () => {
    renderWithProviders(<GardenNextVisitors allDefinitions={[firstPlant, secret]} earned={[buildEarned(firstPlant)]} />);

    expect(screen.queryByRole("region", { name: "Who might visit next" })).not.toBeInTheDocument();
  });
});
