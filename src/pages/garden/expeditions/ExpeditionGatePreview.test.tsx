import { describe, expect, it, vi } from "vitest";
import { renderWithProviders, screen, within } from "@/test/render";
import type { AchievementKey } from "@/constants/achievements";
import type { EarnedAchievement } from "@/services/achievementService";
import ExpeditionGatePreview from "./ExpeditionGatePreview";

vi.mock("@/components/garden/GardenSprites", () => ({
  GardenSprite: ({ element }: { element: string }) => <span data-testid={`sprite-${element}`} />,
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

describe("ExpeditionGatePreview", () => {
  it("shows the chosen creatures on the path, and no others", () => {
    renderWithProviders(<ExpeditionGatePreview team={["stalking_fern_legally"]} earned={[brin, morel]} visualStage="garden" />);

    const gate = screen.getByTestId("expedition-gate");
    expect(within(gate).getByTestId("sprite-sensor_mushroom")).toBeInTheDocument();
    expect(within(gate).queryByTestId("sprite-sprout")).not.toBeInTheDocument();
  });

  it("leaves out a chosen creature that does not live in the Garden", () => {
    renderWithProviders(<ExpeditionGatePreview team={["midnight_mulcher"]} earned={[brin]} visualStage="garden" />);

    expect(within(screen.getByTestId("expedition-gate")).queryByTestId(/sprite-/)).not.toBeInTheDocument();
  });
});
