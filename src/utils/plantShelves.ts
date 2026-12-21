import type { EnrichedPlant, MeasurementPoint, PlantSnooze } from "@/types";
import { getEffectiveHumidity } from "@/utils/effectiveHumidity";
import { estimateDaysLeft } from "@/utils/wateringEstimate";
import { getWateringReport, type WateringReport } from "@/utils/wateringReport";

/** A plant with this many days left or fewer is on the "this week" shelf. */
const DAYS_IN_A_WEEK = 7;

/**
 * The shelves of the dashboard, in the order in which they appear:
 * - today: needs water now.
 * - thisWeek: needs water within seven days.
 * - later: needs water after that.
 * - fineForNow: has enough water, but there is no estimate yet.
 * - cantTell: has no recent reading.
 */
export const SHELF_NAMES = ["today", "thisWeek", "later", "fineForNow", "cantTell"] as const;

export type ShelfName = (typeof SHELF_NAMES)[number];

/** Holds a plant and what the dashboard says about it. */
export interface ShelvedPlant {
  plant: EnrichedPlant;
  /** Whole days until the plant needs water, or null when that cannot be estimated. */
  daysLeft: number | null;
  wateringReport: WateringReport | null;
  /** When the paused reminder comes back, or null when it is not paused. Not set by "I watered it". */
  remindedAgainAt: string | null;
}

export interface PlantShelf {
  name: ShelfName;
  plants: ShelvedPlant[];
}

/** Picks the shelf for a plant. An old reading says nothing about today, so silent sensors come first. */
function getShelfName(plant: EnrichedPlant, daysLeft: number | null): ShelfName {
  if (plant.statuses.includes("OFFLINE") || plant.statuses.includes("NO_SENSOR")) return "cantTell";
  if (plant.statuses.includes("WATERING_NEEDED")) return "today";
  if (daysLeft == null) return "fineForNow";
  return daysLeft <= DAYS_IN_A_WEEK ? "thisWeek" : "later";
}

/** Tells whether the person has already dealt with a plant on the "today" shelf. */
export function isTakenCareOf({ wateringReport, remindedAgainAt }: ShelvedPlant): boolean {
  return wateringReport === "waiting" || remindedAgainAt != null;
}

/** Measures how far a plant's moisture is above its own alert level. Negative means too dry. */
function getMoistureMargin({ humidityPercent, threshold }: EnrichedPlant): number {
  return (humidityPercent ?? 0) - (threshold ?? 0);
}

/**
 * Orders the plants of one shelf by what a person should see first:
 * - the fewest days left
 * - then the driest for its own alert level
 * - then the name
 */
function compareShelvedPlants(a: ShelvedPlant, b: ShelvedPlant): number {
  return (
    (a.daysLeft ?? 0) - (b.daysLeft ?? 0) ||
    getMoistureMargin(a.plant) - getMoistureMargin(b.plant) ||
    a.plant.name.localeCompare(b.plant.name)
  );
}

function shelvePlant(
  plant: EnrichedPlant,
  rawReadings: MeasurementPoint[],
  snooze: PlantSnooze | undefined,
  now: number,
): ShelvedPlant {
  const readings = rawReadings.map(({ value, createdAt }) => ({
    value: getEffectiveHumidity(value, plant.potDepthClass),
    createdAt,
  }));
  const isPaused = snooze?.reason === "later" && new Date(snooze.snoozedUntil).getTime() > now;

  const daysLeft = plant.threshold == null ? null : estimateDaysLeft(readings, plant.threshold, now);

  return {
    plant,
    daysLeft: daysLeft == null ? null : Math.floor(daysLeft),
    wateringReport: getWateringReport(plant, snooze, readings, now),
    remindedAgainAt: isPaused && plant.statuses.includes("WATERING_NEEDED") ? snooze.snoozedUntil : null,
  };
}

/**
 * Sorts plants onto the shelves of the dashboard, and leaves out the shelves that stay empty.
 *
 * - The readings are what the sensors measured. This applies the pot height correction to them.
 * - Plants that were taken care of before the data was loaded come last. A plant that is taken care of now
 *   keeps its place, so that no other plant's buttons appear under the finger.
 */
export function buildPlantShelves(
  plants: EnrichedPlant[],
  readingsByPlantId: Map<number, MeasurementPoint[]>,
  snoozesByPlantId: Map<number, PlantSnooze>,
  loadedAt: number,
): PlantShelf[] {
  const wasTakenCareOfBefore = (shelvedPlant: ShelvedPlant) => {
    const snooze = snoozesByPlantId.get(shelvedPlant.plant.id);
    return isTakenCareOf(shelvedPlant) && snooze != null && new Date(snooze.snoozedAt).getTime() <= loadedAt;
  };

  const shelvedPlants = plants
    .map((plant) =>
      shelvePlant(plant, readingsByPlantId.get(plant.id) ?? [], snoozesByPlantId.get(plant.id), loadedAt),
    )
    .sort(
      (a, b) =>
        Number(wasTakenCareOfBefore(a)) - Number(wasTakenCareOfBefore(b)) || compareShelvedPlants(a, b),
    );

  return SHELF_NAMES.map((name) => ({
    name,
    plants: shelvedPlants.filter(({ plant, daysLeft }) => getShelfName(plant, daysLeft) === name),
  })).filter((shelf) => shelf.plants.length > 0);
}
