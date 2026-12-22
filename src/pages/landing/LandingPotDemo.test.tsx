import { describe, it, expect } from "vitest";
import { fireEvent } from "@testing-library/react";
import { renderWithProviders, screen } from "@/test/render";
import LandingPotDemo from "./LandingPotDemo";

describe("LandingPotDemo", () => {
  it("starts with dry soil and the message that asks for water", () => {
    renderWithProviders(<LandingPotDemo />);

    expect(screen.getByRole("slider", { name: "Soil moisture" })).toHaveValue("18");
    expect(screen.getByRole("img", { name: /The wet part of the soil reaches 18%\.$/ })).toBeInTheDocument();
    expect(screen.getByText("The dashed line is the alert level for a pothos: 30%.")).toBeInTheDocument();
    const message = screen.getByTestId("landing-message");
    expect(message).toHaveTextContent("Plantir, now");
    expect(message).toHaveTextContent("Pothos needs water.");
    expect(message).toHaveTextContent("The soil is at 18%. Water it today.");
  });

  it("stays quiet once the soil is at the alert level or wetter", () => {
    renderWithProviders(<LandingPotDemo />);

    fireEvent.change(screen.getByRole("slider", { name: "Soil moisture" }), { target: { value: "30" } });

    expect(screen.getByRole("img", { name: /reaches 30%\.$/ })).toBeInTheDocument();
    const message = screen.getByTestId("landing-message");
    expect(message).toHaveTextContent("Nothing to do.");
    expect(message).toHaveTextContent("The soil is at 30%. Plantir writes only when the pothos needs water.");
    expect(message).not.toHaveTextContent("Plantir, now");
  });

  it("asks for water again as soon as the soil drops below the alert level", () => {
    renderWithProviders(<LandingPotDemo />);
    const slider = screen.getByRole("slider", { name: "Soil moisture" });

    fireEvent.change(slider, { target: { value: "65" } });
    fireEvent.change(slider, { target: { value: "29" } });

    expect(screen.getByTestId("landing-message")).toHaveTextContent("The soil is at 29%. Water it today.");
  });
});
