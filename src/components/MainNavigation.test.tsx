import { describe, expect, it } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { renderWithProviders, screen, within } from "@/test/render";
import MainNavigation from "./MainNavigation";

function renderNavigation({ isAdmin = false, route = "/dashboard" } = {}) {
  return renderWithProviders(
    <>
      <MainNavigation isAdmin={isAdmin} />
      <Routes>
        <Route path="/garden" element={<div>Garden page</div>} />
        <Route path="*" element={null} />
      </Routes>
    </>,
    { route },
  );
}

describe("MainNavigation", () => {
  it("links to the three main places", () => {
    renderNavigation();

    const menu = within(screen.getByRole("navigation", { name: "Main menu" }));
    expect(menu.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Dashboard",
      "Plants Center",
      "Garden",
    ]);
  });

  it("shows Admin to administrators only", () => {
    const { unmount } = renderNavigation();
    expect(screen.queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
    unmount();

    renderNavigation({ isAdmin: true });
    expect(screen.getByRole("link", { name: "Admin" })).toHaveAttribute("href", "/admin");
  });

  it("marks the current page, whatever its search parameters", () => {
    renderNavigation({ route: "/plants-center?tab=devices" });

    expect(screen.getByRole("link", { name: "Plants Center" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
  });

  it("opens the page of the link that is clicked", async () => {
    const user = userEvent.setup();
    renderNavigation();

    await user.click(screen.getByRole("link", { name: "Garden" }));

    expect(await screen.findByText("Garden page")).toBeInTheDocument();
  });
});
