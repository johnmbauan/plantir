import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders, screen } from "@/test/render";
import SignInBackground from "./SignInBackground";

describe("SignInBackground", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the card over the Garden painting for the time of day", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 22, 21, 30));
    renderWithProviders(<SignInBackground><p>Sign in here</p></SignInBackground>);

    expect(screen.getByText("Sign in here")).toBeInTheDocument();
    expect(screen.getByTestId("sign-in-background")).toHaveAttribute("data-time-of-day", "night");
  });
});
