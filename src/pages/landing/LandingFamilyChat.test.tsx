import { describe, it, expect } from "vitest";
import { renderWithProviders, screen, within } from "@/test/render";
import LandingFamilyChat from "./LandingFamilyChat";

describe("LandingFamilyChat", () => {
  it("shows an alert in a family chat, and someone at home offering to water", () => {
    renderWithProviders(<LandingFamilyChat />);

    expect(screen.getByRole("heading", { name: "Whoever is home can water it." })).toBeInTheDocument();
    const chat = screen.getByRole("group", { name: "A family chat on Telegram" });
    expect(within(chat).getByText("Casa Rossi")).toBeInTheDocument();
    expect(within(chat).getByText("Pothos needs water. The soil is at 18%.")).toBeInTheDocument();
    expect(within(chat).getByText("I'm away until Sunday.")).toBeInTheDocument();
    expect(within(chat).getByText("I'll do it after lunch.")).toBeInTheDocument();
  });
});
