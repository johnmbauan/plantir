import { DASHBOARD_PATH, GARDEN_PATH } from "@/constants/routes";

/** Holds one place in the main menu: its address and the translation key of its name. */
export interface NavigationPlace {
  path: string;
  labelKey: string;
}

const NAVIGATION_PLACES: NavigationPlace[] = [
  { path: DASHBOARD_PATH, labelKey: "nav.dashboard" },
  { path: "/plants-center", labelKey: "nav.plantsCenter" },
  { path: GARDEN_PATH, labelKey: "nav.garden" },
];

const ADMIN_PLACE: NavigationPlace = { path: "/admin", labelKey: "nav.admin" };

/** Lists the places the main menu links to. Only administrators get Admin. */
export function getNavigationPlaces(isAdmin: boolean): NavigationPlace[] {
  return isAdmin ? [...NAVIGATION_PLACES, ADMIN_PLACE] : NAVIGATION_PLACES;
}
