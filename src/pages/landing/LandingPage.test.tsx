import "@/test/mocks/supabase";
import { describe, it, expect, vi, beforeEach } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { renderWithProviders, screen, waitFor } from "@/test/render";
import { buildSession } from "@/test/builders/session";
import { mockSession, mockOnAuthStateChange, resetSupabaseMocks } from "@/test/mocks/supabase";
import { GUEST_LOCALE_STORAGE_KEY } from "@/i18n/guestLocale";
import i18n from "@/i18n";
import LandingPage from "./LandingPage";

function renderLanding(route = "/") {
  return renderWithProviders(
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/plants" element={<div>Dashboard page</div>} />
      <Route path="/set-password" element={<div>Set password page</div>} />
      <Route path="/login" element={<div>Login page</div>} />
    </Routes>,
    { route },
  );
}

describe("LandingPage", () => {
  beforeEach(() => {
    resetSupabaseMocks();
    mockSession(null);
    localStorage.removeItem(GUEST_LOCALE_STORAGE_KEY);
    void i18n.changeLanguage("en");
  });

  it("renders nothing while the session is loading", async () => {
    mockOnAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    });

    renderLanding();

    await waitFor(() => {
      expect(
        screen.queryByRole("heading", {
          name: "Your plant can't tell you it's thirsty. This can.",
        }),
      ).not.toBeInTheDocument();
      expect(screen.queryByText("Dashboard page")).not.toBeInTheDocument();
    });
  });

  it("renders the marketing page for visitors", async () => {
    renderLanding();

    expect(
      await screen.findByRole("heading", { name: "Your plant can't tell you it's thirsty. This can." }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Stop guessing when to water. A sensor in the soil measures the moisture on your own Wi-Fi, and tells you, or whoever is home, when it is time.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Drag the soil level. See the message you would get." })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Whoever is home can water it." })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Set up in three minutes" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "A garden grows with your plants" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Want one for your plants?" })).toBeInTheDocument();
    const photo = screen.getByRole("img", {
      name: "Example photo: a Plantir sensor pushed into the soil of a pothos on a sunny windowsill",
    });
    expect(photo).toHaveAttribute("src", "/landing/sensor.jpg");
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    const askLinks = screen.getAllByRole("link", { name: "Ask for a sensor" });
    expect(askLinks).toHaveLength(2);
    for (const link of askLinks) {
      expect(link).toHaveAttribute("href", "mailto:ciao@plantir.green?subject=I'd%20like%20a%20Plantir");
    }
  });

  it("redirects signed-in users to the dashboard", async () => {
    mockSession(buildSession());
    renderLanding();

    expect(await screen.findByText("Dashboard page")).toBeInTheDocument();
  });

  it("redirects invited users to set-password", async () => {
    mockSession(
      buildSession({
        user: {
          id: "user-1",
          email: "invited@example.com",
          user_metadata: { needs_password_setup: true },
        },
      }),
    );
    renderLanding();

    expect(await screen.findByText("Set password page")).toBeInTheDocument();
  });

  it("switches language and remembers the guest choice", async () => {
    const user = userEvent.setup();
    renderLanding();

    await screen.findByRole("heading", { name: "Your plant can't tell you it's thirsty. This can." });

    await user.click(screen.getByRole("radio", { name: "Italiano" }));

    expect(
      await screen.findByRole("heading", { name: "La tua pianta non può dirti che ha sete. Questo sì." }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Chiedi un sensore" })).toHaveLength(2);
    expect(localStorage.getItem(GUEST_LOCALE_STORAGE_KEY)).toBe("it");

    await user.click(screen.getByRole("radio", { name: "English" }));

    expect(
      await screen.findByRole("heading", { name: "Your plant can't tell you it's thirsty. This can." }),
    ).toBeInTheDocument();
    expect(localStorage.getItem(GUEST_LOCALE_STORAGE_KEY)).toBe("en");
  });
});
