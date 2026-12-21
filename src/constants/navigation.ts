import { GARDEN_PATH, PLANTS_PATH, SENSORS_PATH } from "@/constants/routes";

/** Holds one place in the main menu: its address and the translation key of its name. */
export interface NavigationPlace {
  path: string;
  labelKey: string;
}

const NAVIGATION_PLACES: NavigationPlace[] = [
  { path: PLANTS_PATH, labelKey: "nav.plants" },
  { path: SENSORS_PATH, labelKey: "nav.sensors" },
  { path: GARDEN_PATH, labelKey: "nav.garden" },
];

const ADMIN_PLACE: NavigationPlace = { path: "/admin", labelKey: "nav.admin" };

/** Lists the places the main menu links to. Only administrators get Admin. */
export function getNavigationPlaces(isAdmin: boolean): NavigationPlace[] {
  return isAdmin ? [...NAVIGATION_PLACES, ADMIN_PLACE] : NAVIGATION_PLACES;
}
