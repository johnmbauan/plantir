import { describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, screen } from "@/test/render";
import type { EarnedAchievement } from "@/services/achievementService";
import type { UserExpedition } from "@/services/expeditionService";
import GardenLatestStory from "./GardenLatestStory";

function buildExpedition(overrides: Partial<UserExpedition>): UserExpedition {
  return {
    id: "e1",
    destination_id: "first_outing",
    duration_key: "instant",
    team: ["hello_my_name_is"],
    started_at: "2026-12-15T09:00:00Z",
    returns_at: "2026-12-15T09:00:00Z",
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
  garden_element: "sprout",
  sort_order: 1,
  is_hidden: false,
  unlocked_at: "2026-12-01T00:00:00Z",
};

const firstWalk = buildExpedition({});
const mossLane = buildExpedition({ id: "e2", destination_id: "moss_lane", returns_at: "2026-12-19T18:00:00Z" });
const stillOut = buildExpedition({ id: "e3", destination_id: "seed_hollow", returns_at: "2026-12-25T18:00:00Z", status: "active" });

describe("GardenLatestStory", () => {
  it("shows where the last team went and when, and opens the story", async () => {
    const onReadStory = vi.fn();
    renderWithProviders(<GardenLatestStory expeditions={[firstWalk, mossLane]} earned={[sprout]} onReadStory={onReadStory} />);

    expect(screen.getByRole("heading", { name: "Back from Moss Lane, 19 December" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Read the story" }));
    expect(onReadStory).toHaveBeenCalledOnce();
  });

  it("shows the first lines of the story", () => {
    renderWithProviders(<GardenLatestStory expeditions={[firstWalk]} earned={[sprout]} onReadStory={vi.fn()} />);

    expect(screen.getByText(/^The garden gate stood open/)).toBeInTheDocument();
  });

  it("shows nothing before the first team comes home", () => {
    renderWithProviders(<GardenLatestStory expeditions={[stillOut]} earned={[sprout]} onReadStory={vi.fn()} />);

    expect(screen.queryByRole("button", { name: "Read the story" })).not.toBeInTheDocument();
  });
});
