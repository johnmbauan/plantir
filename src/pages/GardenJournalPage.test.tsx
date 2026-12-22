import { beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, screen } from "@/test/render";
import type { SanctuaryState } from "@/services/expeditionService";
import GardenJournalPage from "./GardenJournalPage";

const refresh = vi.fn();

/** Holds what the mocked sanctuary hook returns in each test. */
const sanctuary: { loading: boolean; state: SanctuaryState | null } = { loading: false, state: null };

vi.mock("@/components/Garden/useGardenState", () => ({
  useGardenState: () => ({ loading: false, allDefinitions: [], earned: [], earnedCount: 0, newlyUnlockedKeys: [], refresh: vi.fn() }),
}));

vi.mock("@/components/Garden/useSanctuaryState", () => ({
  useSanctuaryState: () => ({ ...sanctuary, refresh, openExpedition: null, travelingKeys: [] }),
}));

/** Builds a sanctuary with one story from the Sanctuary path. */
function buildSanctuaryWithOneStory(): SanctuaryState {
  return {
    sanctuary: null,
    bonds: [],
    events: [],
    discoveries: [],
    expeditions: [{
      id: "e1",
      destination_id: "first_outing",
      duration_key: "instant",
      team: ["hello_my_name_is"],
      started_at: "2026-12-15T09:00:00Z",
      returns_at: "2026-12-15T09:00:00Z",
      status: "welcomed",
      outcome: null,
    }],
  } as unknown as SanctuaryState;
}

describe("GardenJournalPage", () => {
  beforeEach(() => {
    refresh.mockReset().mockResolvedValue(undefined);
    sanctuary.loading = false;
    sanctuary.state = null;
  });

  it("shows the journal with a way back to the Garden", () => {
    sanctuary.state = buildSanctuaryWithOneStory();
    renderWithProviders(<GardenJournalPage />, { route: "/garden/journal" });

    expect(screen.getByRole("link", { name: "Garden" })).toHaveAttribute("href", "/garden");
    expect(screen.getByRole("heading", { name: "Journal" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sanctuary path" })).toBeInTheDocument();
  });

  it("shows a placeholder while the journal loads", () => {
    sanctuary.loading = true;
    renderWithProviders(<GardenJournalPage />);

    expect(screen.getByTestId("journal-loading")).toBeInTheDocument();
  });

  it("offers to try again when the journal did not load", async () => {
    const user = userEvent.setup();
    renderWithProviders(<GardenJournalPage />);

    expect(screen.getByText("The journal did not load. Check your connection and try again.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(refresh).toHaveBeenCalledOnce();
  });
});
