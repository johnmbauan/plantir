import { describe, expect, it } from "vitest";
import { renderWithProviders, screen } from "@/test/render";
import { EXPEDITION_DESTINATIONS } from "@/constants/expeditions";
import KeepsakeDrawing from "./KeepsakeDrawing";

describe("KeepsakeDrawing", () => {
  it.each(EXPEDITION_DESTINATIONS.flatMap((destination) => destination.discoveryIds))(
    "has its own drawing for %s",
    (discoveryId) => {
      renderWithProviders(<KeepsakeDrawing discoveryId={discoveryId} />);
      const drawing = screen.getByTestId("keepsake-drawing");
      expect(drawing).toHaveAttribute("data-keepsake", discoveryId);
      expect(drawing).toHaveAttribute("aria-hidden", "true");
      expect(drawing).not.toBeEmptyDOMElement();
    },
  );

  it("draws a sparkle at the size asked for a keepsake it does not know", () => {
    renderWithProviders(<KeepsakeDrawing discoveryId="moon_shell" size={32} />);
    const drawing = screen.getByTestId("keepsake-drawing");
    expect(drawing).toHaveAttribute("data-keepsake", "unknown");
    expect(drawing).toHaveAttribute("width", "32");
  });
});
