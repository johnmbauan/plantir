import { describe, expect, it } from "vitest";
import { renderWithProviders, screen, within } from "@/test/render";
import ExpeditionJournal from "./ExpeditionJournal";
import type { UserExpedition } from "@/services/expeditionService";

const welcomedFirst: UserExpedition = {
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
};

const welcomedMoss: UserExpedition = {
  ...welcomedFirst,
  id: "e2",
  destination_id: "moss_lane",
  duration_key: "laterToday",
  returns_at: "2026-12-19T18:00:00Z",
  outcome: { ...welcomedFirst.outcome!, chapterKey: "moss_lane_ch1" },
};

const stillOut: UserExpedition = { ...welcomedFirst, id: "e3", destination_id: "seed_hollow", status: "active" };

describe("ExpeditionJournal", () => {
  it("says the journal fills in once a team comes home, and counts every keepsake as waiting", () => {
    renderWithProviders(<ExpeditionJournal expeditions={[stillOut]} discoveries={[]} earned={[]} />);

    expect(screen.getByText("Journeys and discoveries will collect here.")).toBeInTheDocument();
    expect(screen.getByText("8 keepsakes are waiting on the trails.")).toBeInTheDocument();
    const trails = screen.getByRole("region", { name: "Trails" });
    expect(within(trails).getAllByText("Not visited yet")).toHaveLength(3);
  });

  it("puts the latest story first and shows the older one as its opening", () => {
    renderWithProviders(
      <ExpeditionJournal expeditions={[welcomedFirst, welcomedMoss]} discoveries={[]} earned={[]} />,
    );

    const stories = screen.getAllByRole("article");
    expect(within(stories[0]).getByRole("heading", { name: "Moss Lane" })).toBeInTheDocument();
    expect(within(stories[0]).getByText("19 December, the latest return")).toBeInTheDocument();
    expect(within(stories[1]).getByRole("heading", { name: "Sanctuary path" })).toBeInTheDocument();
    expect(within(stories[1]).getByRole("button", { name: "Read the whole story" })).toBeInTheDocument();
  });

  it("shows each keepsake with the trail it came from, and how many are still out there", () => {
    renderWithProviders(
      <ExpeditionJournal
        expeditions={[welcomedFirst, welcomedMoss]}
        discoveries={[
          { discovery_id: "first_outing_journal", expedition_id: "e1", unlocked_at: "2026-12-15T09:00:00Z" },
          { discovery_id: "moss_lane_map", expedition_id: "e2", unlocked_at: "2026-12-19T18:00:00Z" },
        ]}
        earned={[]}
      />,
    );

    const keepsakes = within(screen.getByRole("region", { name: "Keepsakes" })).getAllByRole("listitem");
    expect(keepsakes.map((item) => item.textContent)).toEqual([
      "Moss-stained sketchMoss Lane",
      "First journal pageSanctuary path",
      "6 more are still out there on the trails.",
    ]);
  });

  it("shows how much of each trail is known", () => {
    renderWithProviders(
      <ExpeditionJournal
        expeditions={[welcomedFirst, welcomedMoss]}
        discoveries={[{ discovery_id: "first_outing_journal", expedition_id: "e1", unlocked_at: "2026-12-15T09:00:00Z" }]}
        earned={[]}
      />,
    );

    expect(screen.getByRole("progressbar", { name: "Sanctuary path: 1 of 2 found" })).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Moss Lane: 0 of 3 found" })).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Seed Hollow: Not visited yet" })).toBeInTheDocument();
  });

  it("leaves out the waiting card once every keepsake is found", () => {
    const allIds = [
      "first_outing_journal", "first_outing_pebble",
      "moss_lane_map", "moss_lane_dew", "moss_lane_keepsake",
      "seed_hollow_seed", "seed_hollow_root", "seed_hollow_keepsake",
    ];
    renderWithProviders(
      <ExpeditionJournal
        expeditions={[welcomedFirst]}
        discoveries={allIds.map((id) => ({ discovery_id: id, expedition_id: "e1", unlocked_at: "2026-12-15T09:00:00Z" }))}
        earned={[]}
      />,
    );

    expect(within(screen.getByRole("region", { name: "Keepsakes" })).getAllByRole("listitem")).toHaveLength(8);
    expect(screen.queryByText(/still out there|waiting on the trails/)).not.toBeInTheDocument();
  });
});
