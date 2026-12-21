import type { EnrichedPlant, MeasurementPoint, PlantSnooze } from "@/types";

const MS_PER_HOUR = 3_600_000;

/** After two days, what the person said about a watering no longer explains the reading. */
export const WATERING_REPORT_MAX_AGE_HOURS = 48;

/** A smaller rise can be noise from the sensor. */
const NOTICED_WATER_INCREASE = 5;

/**
 * Says where a plant stands after the person tapped "I watered it":
 * - waiting: the sensor has not measured the soil since then.
 * - unnoticed: it has measured the soil, and found it as dry as before.
 */
export type WateringReport = "waiting" | "unnoticed";

/**
 * Works out how long to pause the reminder after a reported watering, in hours. It lasts two reporting
 * intervals, so the next reading arrives before the reminder comes back, even when one is missed.
 */
export function getWateringPauseHours(sleepDurationSeconds: number | null): number {
  const intervalHours = (sleepDurationSeconds ?? 0) / 3600;
  return Math.min(WATERING_REPORT_MAX_AGE_HOURS, Math.max(1, intervalHours * 2));
}

/** Compares what the person said about a watering with what the sensor measured afterwards. */
export function getWateringReport(
  plant: EnrichedPlant,
  snooze: PlantSnooze | undefined,
  readings: MeasurementPoint[],
  now: number = Date.now(),
): WateringReport | null {
  if (snooze?.reason !== "watered" || !plant.statuses.includes("WATERING_NEEDED")) return null;

  const reportedAt = new Date(snooze.snoozedAt).getTime();
  if (now - reportedAt > WATERING_REPORT_MAX_AGE_HOURS * MS_PER_HOUR) return null;
  if (!plant.lastMeasuredAt || new Date(plant.lastMeasuredAt).getTime() <= reportedAt) return "waiting";

  const readingBefore = readings.filter((reading) => new Date(reading.createdAt).getTime() <= reportedAt).pop();
  const increase = readingBefore ? (plant.humidityPercent ?? 0) - readingBefore.value : 0;
  return increase >= NOTICED_WATER_INCREASE ? null : "unnoticed";
}
