import { describe, it, expect } from "vitest";
import { renderWithProviders, screen } from "@/test/render";
import LandingDevicePhoto from "./LandingDevicePhoto";

describe("LandingDevicePhoto", () => {
  it("shows the example photo of the sensor in a pot", () => {
    renderWithProviders(<LandingDevicePhoto />);

    const photo = screen.getByRole("img", {
      name: "Example photo: a Plantir sensor pushed into the soil of a pothos on a sunny windowsill",
    });
    expect(photo).toHaveAttribute("src", "/landing/sensor.jpg");
    expect(photo).toHaveAttribute("width", "1200");
    expect(photo).toHaveAttribute("height", "800");
  });
});
