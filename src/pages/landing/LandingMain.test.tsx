import { describe, it, expect } from "vitest";
import { renderWithProviders, screen } from "@/test/render";
import { contactMailto } from "@/constants/contact";
import LandingMain from "./LandingMain";

const MAILTO = contactMailto("I'd like a Plantir");

describe("LandingMain", () => {
  it("shows the promise, the sections in the soil, the Garden and a way to ask for a sensor", async () => {
    renderWithProviders(<LandingMain />);

    expect(screen.getByRole("heading", { level: 1, name: "Your plant can't tell you it's thirsty. This can." })).toBeInTheDocument();
    expect(screen.getByText("by email, to ciao@plantir.green")).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Soil moisture" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "A family chat on Telegram" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Set up in three minutes" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "A garden grows with your plants" })).toBeInTheDocument();

    const askLinks = screen.getAllByRole("link", { name: "Ask for a sensor" });
    expect(askLinks).toHaveLength(2);
    for (const link of askLinks) expect(link).toHaveAttribute("href", MAILTO);
  });
});
