import type { PlantOverview } from "@/types";
import { compareNullableNumber } from "@/utils/sort";

export const PLANTS_SORTS = [
  "urgency",
  "humidity-low",
  "humidity-high",
  "last-seen",
  "name",
] as const;

export type PlantsSort = (typeof PLANTS_SORTS)[number];

export const DEFAULT_PLANTS_SORT: PlantsSort = "urgency";

export const PLANTS_SORT_STORAGE_KEY = "plantir_dashboard_sort_choice";

/**
 * The key used before "urgency" existed. The dashboard wrote its default, "humidity-low", under
 * this key on every visit, so that value does not show that the person chose it.
 */
export const LEGACY_PLANTS_SORT_STORAGE_KEY = "plantir_dashboard_sort";
const LEGACY_DEFAULT_SORT: PlantsSort = "humidity-low";

function isPlantsSort(value: string | null): value is PlantsSort {
  return PLANTS_SORTS.includes(value as PlantsSort);
}

/** Reads the order the person chose for the dashboard, or returns the default order. */
export function readPlantsSort(): PlantsSort {
  const chosenSort = localStorage.getItem(PLANTS_SORT_STORAGE_KEY);
  if (isPlantsSort(chosenSort)) return chosenSort;

  const legacySort = localStorage.getItem(LEGACY_PLANTS_SORT_STORAGE_KEY);
  if (isPlantsSort(legacySort) && legacySort !== LEGACY_DEFAULT_SORT) return legacySort;

  return DEFAULT_PLANTS_SORT;
}

/** Saves the order the person chose, so the dashboard opens with it next time. */
export function writePlantsSort(sort: PlantsSort): void {
  localStorage.setItem(PLANTS_SORT_STORAGE_KEY, sort);
}

/**
 * Ranks how soon a plant needs a person. Lower ranks come first:
 * - 0: it needs water.
 * - 1: its sensor is offline or its battery is almost empty.
 * - 2: it is healthy.
 * - 3: it has no sensor, so nothing is known about it.
 */
function getUrgencyRank(plant: PlantOverview): number {
  if (plant.statuses.includes("WATERING_NEEDED")) return 0;
  if (plant.statuses.includes("OFFLINE") || plant.statuses.includes("RECHARGE_NEEDED")) return 1;
  if (plant.statuses.includes("NO_SENSOR")) return 3;
  return 2;
}

/** Measures how far a plant's moisture is above its own alert level. Negative means too dry. */
function getMoistureMargin(plant: PlantOverview): number | null {
  if (plant.humidityPercent == null || plant.minHumidityThreshold == null) return null;
  return plant.humidityPercent - plant.minHumidityThreshold;
}

function getLastReadingTime(plant: PlantOverview): number | null {
  return plant.lastMeasuredAt ? new Date(plant.lastMeasuredAt).getTime() : null;
}

function comparePlants(a: PlantOverview, b: PlantOverview, sort: PlantsSort): number {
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
export function sortPlantsBy(plants: PlantOverview[], sort: PlantsSort): PlantOverview[] {
  return [...plants].sort((a, b) => comparePlants(a, b, sort) || a.name.localeCompare(b.name));
}
