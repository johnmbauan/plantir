export const PLANTS_PATH = "/plants";
export const SENSORS_PATH = "/sensors";
export const GARDEN_PATH = "/garden";
export const GARDEN_JOURNAL_PATH = "/garden/journal";
export const LOGIN_PATH = "/login";
export const FORGOT_PASSWORD_PATH = "/forgot-password";
export const RESET_PASSWORD_PATH = "/reset-password";
export const SET_PASSWORD_PATH = "/set-password";

/** Builds the address of a plant's own page. */
export function buildPlantPagePath(plantId: number): string {
  return `${PLANTS_PATH}/${plantId}`;
}

/** Builds the address of the page that edits a plant. */
export function buildPlantEditPath(plantId: number): string {
  return `${PLANTS_PATH}/${plantId}/edit`;
}
