import { describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, screen, within } from "@/test/render";
import CreatureProfile from "./CreatureProfile";
import type { AchievementDefinition, EarnedAchievement } from "@/services/achievementService";
import type { BondEvent, UserExpedition } from "@/services/expeditionService";

const definition: AchievementDefinition = {
  key: "hello_my_name_is",
  name: "First Plant",
  description: "Create your first plant.",
  gardenElement: "sprout",
  sortOrder: 1,
  isHidden: false,
};

const rillDefinition: AchievementDefinition = {
  key: "hydration_hero",
  name: "Watered in Time",
  description: "Water a plant within 48 hours of a watering alert.",
  gardenElement: "watering_can",
  sortOrder: 7,
  isHidden: false,
};

const earned: EarnedAchievement = { ...definition, unlockedAt: "2026-09-24T00:00:00Z" };
const rillEarned: EarnedAchievement = { ...rillDefinition, unlockedAt: "2026-09-24T00:00:00Z" };
const outingDate = new Date("2026-09-24T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const movedInDate = new Date("2026-09-24T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

const welcomed: UserExpedition = {
  id: "e1",
  destinationId: "first_outing",
  durationKey: "instant",
  team: ["hello_my_name_is"],
  startedAt: "2026-09-24T00:00:00Z",
  returnsAt: "2026-09-24T00:00:00Z",
  status: "welcomed",
  outcome: null,
};

/** Builds a bond event from an expedition, with the subject it points at. */
function buildExpeditionEvent(id: string, subjectId: string): BondEvent {
  return {
    id,
    achievementKey: "hello_my_name_is",
    source: "expedition",
    points: 20,
    reasonCode: "expedition",
    subjectId: subjectId,
    createdAt: "2026-09-24T00:00:00Z",
  };
}

/** Makes every media query match, as on a phone, and returns a function that puts the old behaviour back. */
function pretendPhoneScreen(): () => void {
  const wideMatchMedia = window.matchMedia;
  window.matchMedia = ((query: string) => ({ ...wideMatchMedia(query), matches: true })) as typeof window.matchMedia;
  return () => {
    window.matchMedia = wideMatchMedia;
  };
}

describe("CreatureProfile", () => {
  it("shows the name, who the creature is, the bond and when it moved in", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <CreatureProfile
        creatureKey="hello_my_name_is"
        definition={definition}
        earned={earned}
        bond={{ achievementKey: "hello_my_name_is", bondPoints: 25, bondLevel: 2, updatedAt: "2026-09-24T00:00:00Z" }}
        events={[buildExpeditionEvent("ev1", "first_outing")]}
        discoveries={[]}
        history={[welcomed]}
        visualStage="soil"
        onClose={onClose}
      />,
    );
    expect(screen.getByRole("heading", { name: "Brin" })).toBeInTheDocument();
    expect(screen.getByText(
      "A small sprout-creature that notices every new leaf. Eager, gentle, and always first to look around a corner.",
    )).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Familiar" })).toBeInTheDocument();
    expect(screen.getByText("25 of 80 to Trusted")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Bond" })).toBeInTheDocument();
    expect(screen.getByText(
      "The bond grows when Brin comes home from an expedition, and a little whenever you look after your plants.",
    )).toBeInTheDocument();
    expect(screen.getByText(`Moved in on ${movedInDate}, for the First Plant milestone.`)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("puts the latest memory first and lists the earlier ones under it", () => {
    renderWithProviders(
      <CreatureProfile
        creatureKey="hello_my_name_is"
        definition={definition}
        earned={earned}
        bond={{ achievementKey: "hello_my_name_is", bondPoints: 400, bondLevel: 5, updatedAt: "2026-09-24T00:00:00Z" }}
        events={[]}
        discoveries={[]}
        history={[]}
        visualStage="soil"
        onClose={vi.fn()}
      />,
    );
    const memory = screen.getByRole("region", { name: "Latest memory" });
    expect(within(memory).getByText("It now greets new plants before anyone else has noticed them.")).toBeInTheDocument();
    expect(within(memory).getByText("Earlier memories")).toBeInTheDocument();
    expect(within(memory).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "It started leaving tiny pebble trails so no one would get lost in the sanctuary.",
      "It learned the names of the watering days by the sound of the can.",
      "Brin sat in the first pot and decided this was home.",
    ]);
    expect(screen.getByText("This is as close as you can be.")).toBeInTheDocument();
    expect(screen.queryByText(/ of .* to /)).not.toBeInTheDocument();
    expect(screen.getByText("Open. Send it from the button at the top.")).toBeInTheDocument();
  });

  it("shows one memory without the earlier list", () => {
    renderWithProviders(
      <CreatureProfile
        creatureKey="hello_my_name_is"
        definition={definition}
        earned={earned}
        bond={{ achievementKey: "hello_my_name_is", bondPoints: 25, bondLevel: 2, updatedAt: "2026-09-24T00:00:00Z" }}
        events={[]}
        discoveries={[]}
        history={[]}
        visualStage="soil"
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText("Brin sat in the first pot and decided this was home.")).toBeInTheDocument();
    expect(screen.queryByText("Earlier memories")).not.toBeInTheDocument();
  });

  it("names what an outing found, once per expedition", () => {
    renderWithProviders(
      <CreatureProfile
        creatureKey="hello_my_name_is"
        definition={definition}
        earned={earned}
        bond={{ achievementKey: "hello_my_name_is", bondPoints: 25, bondLevel: 2, updatedAt: "2026-09-24T00:00:00Z" }}
        events={[buildExpeditionEvent("ev1", "e1")]}
        discoveries={[{ discoveryId: "first_outing_pebble", expeditionId: "e1", unlockedAt: "2026-09-24T00:00:00Z" }]}
        history={[welcomed]}
        visualStage="soil"
        onClose={vi.fn()}
      />,
    );
    const outings = screen.getByRole("region", { name: "Outings" });
    expect(within(outings).getAllByRole("listitem")).toHaveLength(1);
    expect(within(outings).getByText("Sanctuary path")).toBeInTheDocument();
    expect(within(outings).getByText(outingDate)).toBeInTheDocument();
    expect(within(outings).getByText("Found: Warm pebble.")).toBeInTheDocument();
    expect(screen.queryByText("The bond grew.")).not.toBeInTheDocument();
  });

  it("says the bond grew when an outing found nothing", () => {
    renderWithProviders(
      <CreatureProfile
        creatureKey="hello_my_name_is"
        definition={definition}
        earned={earned}
        bond={{ achievementKey: "hello_my_name_is", bondPoints: 25, bondLevel: 2, updatedAt: "2026-09-24T00:00:00Z" }}
        events={[buildExpeditionEvent("ev1", "first_outing")]}
        discoveries={[]}
        history={[welcomed]}
        visualStage="soil"
        onClose={vi.fn()}
      />,
    );
    expect(screen.getAllByText("Sanctuary path")).toHaveLength(1);
    expect(screen.getByText("The bond grew.")).toBeInTheDocument();
  });

  it("leaves out memories, the mission and outings when there are none yet", () => {
    renderWithProviders(
      <CreatureProfile
        creatureKey="hydration_hero"
        definition={rillDefinition}
        earned={rillEarned}
        bond={null}
        events={[]}
        discoveries={[]}
        history={[]}
        visualStage="soil"
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByRole("heading", { name: "Rill" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "New Arrival" })).toBeInTheDocument();
    expect(screen.getByText("0 of 20 to Familiar")).toBeInTheDocument();
    const strengths = screen.getByRole("region", { name: "Strengths" });
    expect(within(strengths).getByText("Recovery")).toBeInTheDocument();
    expect(within(strengths).getByText("Plant knowledge")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Latest memory" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Mission" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Outings" })).not.toBeInTheDocument();
  });

  it("lists a care event with its reason and date, and no blank trail", () => {
    renderWithProviders(
      <CreatureProfile
        creatureKey="hello_my_name_is"
        definition={definition}
        earned={earned}
        bond={{ achievementKey: "hello_my_name_is", bondPoints: 8, bondLevel: 1, updatedAt: "2026-09-24T00:00:00Z" }}
        events={[{
          id: "care1",
          achievementKey: "hello_my_name_is",
          source: "care",
          points: 8,
          reasonCode: "care_profile",
          subjectId: "once",
          createdAt: "2026-09-24T00:00:00Z",
        }]}
        discoveries={[]}
        history={[]}
        visualStage="soil"
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText("The bond grew because you finished your garden profile.")).toBeInTheDocument();
    expect(screen.getByText(outingDate)).toBeInTheDocument();
    expect(screen.queryByText("The bond grew.")).not.toBeInTheDocument();
  });

  it("puts the latest outing first, whether it was an expedition or care", () => {
    renderWithProviders(
      <CreatureProfile
        creatureKey="hello_my_name_is"
        definition={definition}
        earned={earned}
        bond={{ achievementKey: "hello_my_name_is", bondPoints: 30, bondLevel: 2, updatedAt: "2026-09-26T00:00:00Z" }}
        events={[{
          id: "care1",
          achievementKey: "hello_my_name_is",
          source: "care",
          points: 8,
          reasonCode: "care_watering",
          subjectId: "1",
          createdAt: "2026-09-26T00:00:00Z",
        }]}
        discoveries={[]}
        history={[welcomed]}
        visualStage="soil"
        onClose={vi.fn()}
      />,
    );
    const rows = within(screen.getByRole("region", { name: "Outings" })).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("The bond grew because you watered in time after an alert.");
    expect(rows[1]).toHaveTextContent("Sanctuary path");
  });

  it("does not invent a place name for an outing with an unknown trail", () => {
    renderWithProviders(
      <CreatureProfile
        creatureKey="hello_my_name_is"
        definition={definition}
        earned={earned}
        bond={{ achievementKey: "hello_my_name_is", bondPoints: 20, bondLevel: 2, updatedAt: "2026-09-24T00:00:00Z" }}
        events={[buildExpeditionEvent("ev-unknown", "exp-uuid-not-a-trail")]}
        discoveries={[]}
        history={[]}
        visualStage="soil"
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText("An outing")).toBeInTheDocument();
    expect(screen.getByText("The bond grew.")).toBeInTheDocument();
  });

  it("keeps an unnamed trail as a single outing, dated from when it started", () => {
    renderWithProviders(
      <CreatureProfile
        creatureKey="hello_my_name_is"
        definition={definition}
        earned={earned}
        bond={{ achievementKey: "hello_my_name_is", bondPoints: 20, bondLevel: 2, updatedAt: "2026-09-24T00:00:00Z" }}
        events={[]}
        discoveries={[]}
        history={[{ ...welcomed, destinationId: "unknown_trail", returnsAt: "" }]}
        visualStage="soil"
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText("An outing")).toBeInTheDocument();
    expect(screen.getByText(outingDate)).toBeInTheDocument();
    expect(screen.queryByText("The bond grew.")).not.toBeInTheDocument();
  });

  it("fills the screen on a phone", () => {
    const restoreMatchMedia = pretendPhoneScreen();
    try {
      renderWithProviders(
        <CreatureProfile
          creatureKey="hello_my_name_is"
          definition={definition}
          earned={earned}
          bond={null}
          events={[]}
          discoveries={[]}
          history={[]}
          visualStage="soil"
          onClose={vi.fn()}
        />,
      );
      expect(screen.getByRole("dialog")).toHaveAttribute("data-full-screen", "true");
    } finally {
      restoreMatchMedia();
    }
  });
});
