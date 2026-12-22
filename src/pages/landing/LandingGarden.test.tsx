import { describe, it, expect } from "vitest";
import { renderWithProviders, screen } from "@/test/render";
import LandingGarden from "./LandingGarden";

describe("LandingGarden", () => {
  it("shows the Garden with four creatures and what it is", () => {
    renderWithProviders(<LandingGarden />);

    expect(screen.getByRole("heading", { name: "A garden grows with your plants" })).toBeInTheDocument();
    expect(screen.getByText("Look after them and small creatures move in, then go exploring.")).toBeInTheDocument();
    expect(screen.getAllByTestId("landing-garden-creature")).toHaveLength(4);
  });
});
