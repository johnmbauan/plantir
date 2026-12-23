import { describe, expect, it } from "vitest";
import { renderWithProviders, screen } from "@/test/render";
import type { EarnedAchievement } from "@/services/achievementService";
import type { UserExpedition } from "@/services/expeditionService";
import GardenLatestStory from "./GardenLatestStory";

function buildExpedition(overrides: Partial<UserExpedition>): UserExpedition {
  return {
    id: "e1",
    destinationId: "first_outing",
    durationKey: "instant",
    team: ["hello_my_name_is"],
    startedAt: "2026-12-15T09:00:00Z",
    returnsAt: "2026-12-15T09:00:00Z",
    status: "welcomed",
    outcome: {
      chapterKey: "first_outing_ch1",
      extraChapterKey: null,
      hookKey: null,
      cast: { lead: "hello_my_name_is", scout: "hello_my_name_is", anchor: "hello_my_name_is" },
      discoveryIds: [],
      talentMatches: [],
      observations: [],
      bondGrants: [],
    },
    ...overrides,
  };
}

const sprout: EarnedAchievement = {
  key: "hello_my_name_is",
  name: "First Plant",
  description: "Create your first plant.",
  gardenElement: "sprout",
  sortOrder: 1,
  isHidden: false,
  unlockedAt: "2026-12-01T00:00:00Z",
};

const firstWalk = buildExpedition({});
const mossLane = buildExpedition({ id: "e2", destinationId: "moss_lane", returnsAt: "2026-12-19T18:00:00Z" });
const stillOut = buildExpedition({ id: "e3", destinationId: "seed_hollow", returnsAt: "2026-12-25T18:00:00Z", status: "active" });

describe("GardenLatestStory", () => {
  it("shows where the last team went and when, and links to the whole story", () => {
    renderWithProviders(<GardenLatestStory expeditions={[firstWalk, mossLane]} earned={[sprout]} storyPath="/garden/journal" />);

    expect(screen.getByRole("heading", { name: "Back from Moss Lane, 19 December" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Read the story" })).toHaveAttribute("href", "/garden/journal");
  });

  it("shows the first lines of the story", () => {
    renderWithProviders(<GardenLatestStory expeditions={[firstWalk]} earned={[sprout]} storyPath="/garden/journal" />);

    expect(screen.getByText(/^The garden gate stood open/)).toBeInTheDocument();
  });

  it("shows nothing before the first team comes home", () => {
    renderWithProviders(<GardenLatestStory expeditions={[stillOut]} earned={[sprout]} storyPath="/garden/journal" />);

    expect(screen.queryByRole("link", { name: "Read the story" })).not.toBeInTheDocument();
  });
});
