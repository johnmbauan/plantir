import { describe, it, expect } from "vitest";
import { renderWithProviders, screen } from "@/test/render";
import { contactMailto } from "@/constants/contact";
import LandingContact from "./LandingContact";

describe("LandingContact", () => {
  it("asks for a sensor by email", () => {
    renderWithProviders(<LandingContact />);

    expect(screen.getByRole("heading", { name: "Want one for your plants?" })).toBeInTheDocument();
    expect(screen.getByText("Write to ciao@plantir.green and tell us about them.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ask for a sensor" })).toHaveAttribute("href", contactMailto("I'd like a Plantir"));
  });
});
