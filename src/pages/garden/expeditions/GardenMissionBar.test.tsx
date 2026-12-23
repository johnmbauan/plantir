import { describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, screen } from "@/test/render";
import i18n from "@/i18n";
import GardenMissionBar from "./GardenMissionBar";
import { formatReturnLabel } from "./formatReturnLabel";
import type { EarnedAchievement } from "@/services/achievementService";
import type { UserExpedition } from "@/services/expeditionService";

vi.mock("@/components/garden/GardenSprites", () => ({
  GardenSprite: () => <span data-testid="sprite" />,
}));

const sprout: EarnedAchievement = {
  key: "hello_my_name_is",
  name: "First Plant",
  description: "Create your first plant.",
  gardenElement: "sprout",
  sortOrder: 1,
  isHidden: false,
  unlockedAt: "2026-09-24T00:00:00Z",
};

const expedition: UserExpedition = {
  id: "e1",
  destinationId: "moss_lane",
  durationKey: "laterToday",
  team: ["hello_my_name_is", "hydration_hero"],
  startedAt: "2026-10-06T08:00:00.000Z",
  returnsAt: "2026-10-06T16:00:00.000Z",
  status: "active",
  outcome: null,
};

describe("GardenMissionBar", () => {
  it("shows destination, team names, and help", async () => {
    const onOpenHelp = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <GardenMissionBar
        expedition={expedition}
        earned={[sprout]}
        cancelOpen={false}
        onAskCancel={vi.fn()}
        onConfirmCancel={vi.fn()}
        onKeepGoing={vi.fn()}
        onOpenHelp={onOpenHelp}
      />,
    );
    expect(screen.getByText("Expedition in progress")).toBeInTheDocument();
    expect(screen.getByText("Moss Lane")).toBeInTheDocument();
    expect(screen.getByText("Brin")).toBeInTheDocument();
    expect(screen.getByText("Rill")).toBeInTheDocument();
    expect(screen.getByTestId("sprite")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "How expeditions work" }));
    expect(onOpenHelp).toHaveBeenCalledTimes(1);
  });

  it("says when the team comes back", () => {
    renderWithProviders(
      <GardenMissionBar
        expedition={expedition}
        earned={[sprout]}
        cancelOpen={false}
        onAskCancel={vi.fn()}
        onConfirmCancel={vi.fn()}
        onKeepGoing={vi.fn()}
        onOpenHelp={vi.fn()}
      />,
    );

    expect(screen.getByText(formatReturnLabel(expedition.returnsAt, "en", i18n.t))).toBeInTheDocument();
  });

  it("asks to call the team back", async () => {
    const onAskCancel = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <GardenMissionBar
        expedition={expedition}
        earned={[sprout]}
        cancelOpen={false}
        onAskCancel={onAskCancel}
        onConfirmCancel={vi.fn()}
        onKeepGoing={vi.fn()}
        onOpenHelp={vi.fn()}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Call them back" }));
    expect(onAskCancel).toHaveBeenCalledTimes(1);
  });

  it("confirms or keeps going from the cancel prompt", async () => {
    const onConfirmCancel = vi.fn();
    const onKeepGoing = vi.fn();
    const user = userEvent.setup();
    const { rerender } = renderWithProviders(
      <GardenMissionBar
        expedition={expedition}
        earned={[sprout]}
        cancelOpen
        onAskCancel={vi.fn()}
        onConfirmCancel={onConfirmCancel}
        onKeepGoing={onKeepGoing}
        onOpenHelp={vi.fn()}
      />,
    );
    expect(screen.getByText("They will return safely. There will be no discovery or bond progress.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Let them continue" }));
    expect(onKeepGoing).toHaveBeenCalledTimes(1);

    rerender(
      <GardenMissionBar
        expedition={expedition}
        earned={[sprout]}
        cancelOpen
        onAskCancel={vi.fn()}
        onConfirmCancel={onConfirmCancel}
        onKeepGoing={onKeepGoing}
        onOpenHelp={vi.fn()}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Call them back" }));
    expect(onConfirmCancel).toHaveBeenCalledTimes(1);
  });

  it("disables the confirm action while busy", () => {
    renderWithProviders(
      <GardenMissionBar
        expedition={expedition}
        earned={[sprout]}
        cancelOpen
        busy
        onAskCancel={vi.fn()}
        onConfirmCancel={vi.fn()}
        onKeepGoing={vi.fn()}
        onOpenHelp={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Call them back" })).toBeDisabled();
  });

  it("formats return times with the Italian locale", async () => {
    await i18n.changeLanguage("it");
    try {
      renderWithProviders(
        <GardenMissionBar
          expedition={expedition}
          earned={[sprout]}
          cancelOpen={false}
          onAskCancel={vi.fn()}
          onConfirmCancel={vi.fn()}
          onKeepGoing={vi.fn()}
          onOpenHelp={vi.fn()}
        />,
      );
      expect(screen.getByText("Vicolo del muschio")).toBeInTheDocument();
    } finally {
      await i18n.changeLanguage("en");
    }
  });
});
