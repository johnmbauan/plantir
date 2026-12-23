import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, screen } from "@/test/render";
import ExpeditionPlanner, { type PlannerLayout } from "./ExpeditionPlanner";
import type { EarnedAchievement } from "@/services/achievementService";
import type { AchievementKey } from "@/constants/achievements";

vi.mock("@/components/garden/GardenSprites", () => ({
  GardenSprite: () => <span data-testid="sprite" />,
}));

function buildEarned(key: AchievementKey, element: EarnedAchievement["garden_element"]): EarnedAchievement {
  return {
    key,
    name: key,
    description: key,
    garden_element: element,
    sort_order: 1,
    is_hidden: false,
    unlocked_at: "2026-09-24T00:00:00Z",
  };
}

const brin = buildEarned("hello_my_name_is", "sprout");
const morel = buildEarned("stalking_fern_legally", "sensor_mushroom");
const liana = buildEarned("matchmaker_of_moisture", "vine_link");
const peek = buildEarned("dirt_whisperer_initiate", "magnifier");

/** Renders the planner with the team kept in state, as the Garden page does. */
function PlannerWithTeam({
  layout,
  earned,
  onDepart,
  onClose = vi.fn(),
  onOpenHelp,
}: {
  layout: PlannerLayout;
  earned: EarnedAchievement[];
  onDepart: (destinationId: string, duration: string, team: AchievementKey[]) => Promise<void>;
  onClose?: () => void;
  onOpenHelp?: () => void;
}) {
  const [team, setTeam] = useState<AchievementKey[]>([]);
  return (
    <ExpeditionPlanner
      layout={layout}
      earned={earned}
      visualStage="garden"
      team={team}
      onTeamChange={setTeam}
      onDepart={onDepart}
      onClose={onClose}
      onOpenHelp={onOpenHelp}
    />
  );
}

async function pickCreatures(user: ReturnType<typeof userEvent.setup>, names: RegExp[]) {
  for (const name of names) await user.click(screen.getByRole("button", { name }));
}

describe("ExpeditionPlanner beside the scene", () => {
  it("sends a team on the first outing, naming them on the button", async () => {
    const onDepart = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderWithProviders(<PlannerWithTeam layout="panel" earned={[brin, morel, liana]} onDepart={onDepart} />);

    expect(screen.getByRole("button", { name: "Send them out" })).toBeDisabled();
    await pickCreatures(user, [/Brin/]);
    expect(screen.getByText("2 more companions to go.")).toBeInTheDocument();
    await pickCreatures(user, [/Morel/, /Liana/]);
    expect(screen.getByText("Team: 3 of 3 chosen")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Send Brin, Morel and Liana" }));
    expect(onDepart).toHaveBeenCalledWith("first_outing", "instant", [
      "hello_my_name_is",
      "stalking_fern_legally",
      "matchmaker_of_moisture",
    ]);
  });

  it("changes trail and return time, and says which strengths help there", async () => {
    const onDepart = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderWithProviders(<PlannerWithTeam layout="panel" earned={[brin, morel, liana, peek]} onDepart={onDepart} />);

    expect(screen.getByText("Curiosity helps on this trail.")).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: /Moss Lane/ }));
    expect(screen.getByText("Observation and Navigation help on this trail.")).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Tomorrow" }));
    await pickCreatures(user, [/Morel/, /Liana/, /Peek/]);
    await user.click(screen.getByRole("button", { name: "Send Morel, Liana and Peek" }));

    expect(onDepart).toHaveBeenCalledWith("moss_lane", "tomorrow", [
      "stalking_fern_legally",
      "matchmaker_of_moisture",
      "dirt_whisperer_initiate",
    ]);
  });

  it("closes, and opens the help", async () => {
    const onClose = vi.fn();
    const onOpenHelp = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <PlannerWithTeam layout="panel" earned={[brin, morel, liana]} onDepart={vi.fn()} onClose={onClose} onOpenHelp={onOpenHelp} />,
    );

    await user.click(screen.getByRole("button", { name: "How expeditions work" }));
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onOpenHelp).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("explains that expeditions need three creatures", () => {
    renderWithProviders(<PlannerWithTeam layout="panel" earned={[brin, morel]} onDepart={vi.fn()} />);

    expect(screen.getByText("Expeditions open once three creatures live in the garden.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send them out" })).not.toBeInTheDocument();
  });
});

describe("ExpeditionPlanner in steps", () => {
  it("goes through trail, return and team, then sends the team", async () => {
    const onDepart = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderWithProviders(<PlannerWithTeam layout="steps" earned={[brin, morel, liana, peek]} onDepart={onDepart} />);

    expect(screen.getByText("Step 1 of 3: the trail")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: /Seed Hollow/ }));
    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByText("Step 2 of 3: the return")).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "In a few days" }));
    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByText("Step 3 of 3: the team")).toBeInTheDocument();
    expect(screen.getByTestId("expedition-gate")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send the team" })).toBeDisabled();
    await pickCreatures(user, [/Brin/, /Peek/, /Liana/]);
    await user.click(screen.getByRole("button", { name: "Send the team" }));

    expect(onDepart).toHaveBeenCalledWith("seed_hollow", "fewDays", [
      "hello_my_name_is",
      "dirt_whisperer_initiate",
      "matchmaker_of_moisture",
    ]);
  });

  it("goes back a step and keeps the choice made there", async () => {
    const user = userEvent.setup();
    renderWithProviders(<PlannerWithTeam layout="steps" earned={[brin, morel, liana]} onDepart={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(screen.getByRole("button", { name: "Back" }));

    expect(screen.getByText("Step 1 of 3: the trail")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Sanctuary path/ })).toBeChecked();
  });
});
