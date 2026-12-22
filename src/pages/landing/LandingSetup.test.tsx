import { describe, it, expect } from "vitest";
import { renderWithProviders, screen } from "@/test/render";
import LandingSetup from "./LandingSetup";

describe("LandingSetup", () => {
  it("shows the three setup steps in order, each with its drawing", () => {
    renderWithProviders(<LandingSetup />);

    expect(screen.getByRole("heading", { name: "Set up in three minutes" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((step) => step.textContent)).toEqual([
      "1. Add it from your phone. The app gives a code for your Wi-Fi.",
      "2. Push it into the soil. Down to the white line, near the roots.",
      "3. Wait for the first message. A charge lasts a few months.",
    ]);
    for (const step of ["phone", "soil", "message"]) {
      expect(screen.getByTestId(`landing-setup-drawing-${step}`)).not.toBeEmptyDOMElement();
    }
  });
});
