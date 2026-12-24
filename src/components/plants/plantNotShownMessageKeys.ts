/**
 * Holds the title and the description that say why a plant cannot be shown, by reason:
 * - `loadFailed`: reading the plant failed, and trying again may work.
 * - `notFound`: the plant is not in the person's list, for example because it was deleted.
 */
export const PLANT_NOT_SHOWN_MESSAGE_KEYS = {
  loadFailed: { title: "plantPage.loadFailedTitle", description: "plantPage.loadFailedDescription" },
  notFound: { title: "plantPage.notFoundTitle", description: "plantPage.notFoundDescription" },
} as const;
