import type { EnrichedPlant } from "@/types";
import { compareNullableNumber } from "@/utils/sort";

export const DASHBOARD_SORTS = [
  "urgency",
  "humidity-low",
  "humidity-high",
  "last-seen",
  "name",
] as const;

export type DashboardSort = (typeof DASHBOARD_SORTS)[number];

export const DEFAULT_DASHBOARD_SORT: DashboardSort = "urgency";

export const DASHBOARD_SORT_STORAGE_KEY = "plantir_dashboard_sort_choice";

/**
 * The key used before "urgency" existed. The dashboard wrote its default, "humidity-low", under
 * this key on every visit, so that value does not show that the person chose it.
 */
export const LEGACY_DASHBOARD_SORT_STORAGE_KEY = "plantir_dashboard_sort";
const LEGACY_DEFAULT_SORT: DashboardSort = "humidity-low";

function isDashboardSort(value: string | null): value is DashboardSort {
  return DASHBOARD_SORTS.includes(value as DashboardSort);
}

/** Reads the order the person chose for the dashboard, or returns the default order. */
export function readDashboardSort(): DashboardSort {
  const chosenSort = localStorage.getItem(DASHBOARD_SORT_STORAGE_KEY);
  if (isDashboardSort(chosenSort)) return chosenSort;

  const legacySort = localStorage.getItem(LEGACY_DASHBOARD_SORT_STORAGE_KEY);
  if (isDashboardSort(legacySort) && legacySort !== LEGACY_DEFAULT_SORT) return legacySort;

  return DEFAULT_DASHBOARD_SORT;
}

/** Saves the order the person chose, so the dashboard opens with it next time. */
export function writeDashboardSort(sort: DashboardSort): void {
  localStorage.setItem(DASHBOARD_SORT_STORAGE_KEY, sort);
}

/**
 * Ranks how soon a plant needs a person. Lower ranks come first:
 * - 0: it needs water.
 * - 1: its sensor is offline or its battery is almost empty.
 * - 2: it is healthy.
 * - 3: it has no sensor, so nothing is known about it.
 */
function getUrgencyRank(plant: EnrichedPlant): number {
  if (plant.statuses.includes("WATERING_NEEDED")) return 0;
  if (plant.statuses.includes("OFFLINE") || plant.statuses.includes("RECHARGE_NEEDED")) return 1;
  if (plant.statuses.includes("NO_SENSOR")) return 3;
  return 2;
}

/** Measures how far a plant's moisture is above its own alert level. Negative means too dry. */
function getMoistureMargin(plant: EnrichedPlant): number | null {
  if (plant.humidityPercent == null || plant.threshold == null) return null;
  return plant.humidityPercent - plant.threshold;
}

function getLastReadingTime(plant: EnrichedPlant): number | null {
  return plant.lastMeasuredAt ? new Date(plant.lastMeasuredAt).getTime() : null;
}

function comparePlants(a: EnrichedPlant, b: EnrichedPlant, sort: DashboardSort): number {
  switch (sort) {
    case "urgency":
      return (
        getUrgencyRank(a) - getUrgencyRank(b) ||
        compareNullableNumber(getMoistureMargin(a), getMoistureMargin(b), "asc")
      );
    case "humidity-low":
      return compareNullableNumber(a.humidityPercent, b.humidityPercent, "asc");
    case "humidity-high":
      return compareNullableNumber(a.humidityPercent, b.humidityPercent, "desc");
    case "last-seen":
      return compareNullableNumber(getLastReadingTime(a), getLastReadingTime(b), "desc");
    case "name":
      return 0;
  }
}

/** Orders plants for the dashboard. Plants that tie are ordered by name. */
export function sortDashboardPlants(plants: EnrichedPlant[], sort: DashboardSort): EnrichedPlant[] {
  return [...plants].sort((a, b) => comparePlants(a, b, sort) || a.name.localeCompare(b.name));
}
