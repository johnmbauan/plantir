import { describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, screen, within } from "@/test/render";
import ExpeditionCreaturePicker from "./ExpeditionCreaturePicker";
import { EXPEDITION_DESTINATIONS } from "@/constants/expeditions";
import type { AchievementKey } from "@/constants/achievements";
import type { EarnedAchievement } from "@/services/achievementService";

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
const rill = buildEarned("hydration_hero", "watering_can");
const mossLane = EXPEDITION_DESTINATIONS.find((item) => item.id === "moss_lane")!;

describe("ExpeditionCreaturePicker", () => {
  it("shows the strength that helps on the trail, or else the main one", () => {
    renderWithProviders(
      <ExpeditionCreaturePicker earned={[brin, morel, liana]} destination={mossLane} team={[]} onToggle={vi.fn()} />,
    );

    expect(screen.getByRole("button", { name: "Brin, Curiosity" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Morel, Observation" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Liana, Navigation" })).toBeInTheDocument();
  });

  it("numbers the chosen creatures in the order they were chosen", () => {
    renderWithProviders(
      <ExpeditionCreaturePicker
        earned={[brin, morel, liana]}
        destination={mossLane}
        team={["matchmaker_of_moisture", "hello_my_name_is"]}
        onToggle={vi.fn()}
      />,
    );

    expect(within(screen.getByRole("button", { name: /Liana/ })).getByText("1")).toBeInTheDocument();
    expect(within(screen.getByRole("button", { name: /Brin/ })).getByText("2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Morel/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("picks and drops creatures", async () => {
    const onToggle = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <ExpeditionCreaturePicker earned={[brin, morel]} destination={mossLane} team={["hello_my_name_is"]} onToggle={onToggle} />,
    );

    await user.click(screen.getByRole("button", { name: /Brin/ }));
    await user.click(screen.getByRole("button", { name: /Morel/ }));
    expect(onToggle.mock.calls).toEqual([["hello_my_name_is"], ["stalking_fern_legally"]]);
  });

  it("blocks more creatures once three are chosen, but lets a chosen one be dropped", async () => {
    const onToggle = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <ExpeditionCreaturePicker
        earned={[brin, morel, liana, rill]}
        destination={mossLane}
        team={["hello_my_name_is", "stalking_fern_legally", "matchmaker_of_moisture"]}
        onToggle={onToggle}
      />,
    );

    const rillButton = screen.getByRole("button", { name: /Rill/ });
    expect(rillButton).toHaveAttribute("aria-disabled", "true");
    await user.click(rillButton);
    expect(onToggle).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /Brin/ }));
    expect(onToggle).toHaveBeenCalledWith("hello_my_name_is");
  });
});
