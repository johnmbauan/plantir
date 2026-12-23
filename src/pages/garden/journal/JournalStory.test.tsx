import { describe, expect, it } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, screen } from "@/test/render";
import type { EarnedAchievement } from "@/services/achievementService";
import type { UserExpedition } from "@/services/expeditionService";
import JournalStory from "./JournalStory";

/** Builds a welcomed expedition to Moss Lane with Brin, Morel and Chime, changed by the given fields. */
function buildExpedition(overrides: Partial<UserExpedition>): UserExpedition {
  return {
    id: "e2",
    destination_id: "moss_lane",
    duration_key: "laterToday",
    team: ["hello_my_name_is", "stalking_fern_legally", "plant_texted_back"],
    started_at: "2026-12-19T09:00:00Z",
    returns_at: "2026-12-19T18:00:00Z",
    status: "welcomed",
    outcome: {
      chapterKey: "moss_lane_ch1",
      extraChapterKey: null,
      hookKey: "moss_lane_hook1",
      cast: { lead: "hello_my_name_is", scout: "stalking_fern_legally", anchor: "plant_texted_back" },
      discoveryIds: ["moss_lane_map"],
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

const mossLane = buildExpedition({});
const mossLaneOpening = /^Moss Lane begins a few steps past the garden gate\./;
const mossLaneEnding = /^Morel saw the line before the others had said yes/;

describe("JournalStory", () => {
  it("shows the latest return whole, with the team, what they found and what is still out there", () => {
    renderWithProviders(
      <JournalStory expedition={mossLane} earned={[sprout]} foundIds={["moss_lane_map"]} isLatest />,
    );

    expect(screen.getByText("19 December, the latest return")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Moss Lane" })).toBeInTheDocument();
    expect(screen.getByText("With Brin, Morel and Chime")).toBeInTheDocument();
    expect(screen.getByTestId("journal-story-sprites")).not.toBeEmptyDOMElement();
    expect(screen.getByText(mossLaneOpening)).toBeInTheDocument();
    expect(screen.getByText(mossLaneEnding)).toBeInTheDocument();
    expect(screen.getByText("Found: Moss-stained sketch.")).toBeInTheDocument();
    expect(screen.getByText(/The moss line does not end in the clearing\./)).toBeInTheDocument();
    expect(screen.getByTestId("keepsake-drawing")).toHaveAttribute("data-keepsake", "moss_lane_map");
    expect(screen.queryByRole("button", { name: "Read the whole story" })).not.toBeInTheDocument();
  });

  it("shows an older story's opening lines until the reader asks for the rest", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <JournalStory expedition={mossLane} earned={[sprout]} foundIds={["moss_lane_map"]} isLatest={false} />,
    );

    expect(screen.getByText("19 December")).toBeInTheDocument();
    expect(screen.getByText(mossLaneOpening)).toBeInTheDocument();
    expect(screen.queryByText(mossLaneEnding)).not.toBeInTheDocument();
    expect(screen.queryByText("Found: Moss-stained sketch.")).not.toBeInTheDocument();

    const toggle = screen.getByRole("button", { name: "Read the whole story" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    expect(screen.getByText(mossLaneEnding)).toBeInTheDocument();
    expect(screen.getByText("Found: Moss-stained sketch.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show less" }));
    expect(screen.queryByText(mossLaneEnding)).not.toBeInTheDocument();
  });

  it("shows the extra chapter and leaves out the found line when nothing was found", () => {
    renderWithProviders(
      <JournalStory
        expedition={buildExpedition({
          outcome: { ...mossLane.outcome!, extraChapterKey: "first_outing_hook1", hookKey: null },
        })}
        earned={[]}
        foundIds={[]}
        isLatest
      />,
    );

    expect(screen.getByText(/^On the right-hand post of the gate/)).toBeInTheDocument();
    expect(screen.queryByText(/^Found:/)).not.toBeInTheDocument();
  });

  it("shows the team and what they found when the story itself is missing", () => {
    renderWithProviders(
      <JournalStory
        expedition={buildExpedition({ outcome: null })}
        earned={[sprout]}
        foundIds={["moss_lane_map", "moss_lane_dew"]}
        isLatest={false}
      />,
    );

    expect(screen.getByText("With Brin, Morel and Chime")).toBeInTheDocument();
    expect(screen.getByText("Found: Moss-stained sketch and Dew path note.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Read the whole story" })).not.toBeInTheDocument();
  });
});
