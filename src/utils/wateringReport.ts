import type { PlantOverview, MeasurementPoint, PlantSnooze } from "@/types";
import { getEffectiveHumidity } from "@domain/plantHealth";
import { MS_PER_HOUR } from "@/utils/time";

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

/**
 * Compares what the person said about a watering with what the sensor measured afterwards.
 * The readings are what the sensor measured, oldest first. This applies the pot height correction to them.
 */
export function getWateringReport(
  plant: PlantOverview,
  snooze: PlantSnooze | undefined,
  readings: MeasurementPoint[],
  now: number = Date.now(),
): WateringReport | null {
  if (snooze?.reason !== "watered" || !plant.statuses.includes("WATERING_NEEDED")) return null;

  const reportedAt = new Date(snooze.snoozedAt).getTime();
  if (now - reportedAt > WATERING_REPORT_MAX_AGE_HOURS * MS_PER_HOUR) return null;
  if (!plant.lastMeasuredAt || new Date(plant.lastMeasuredAt).getTime() <= reportedAt) return "waiting";

  const readingBefore = readings.filter((reading) => new Date(reading.createdAt).getTime() <= reportedAt).pop();
  const moistureBefore = readingBefore && getEffectiveHumidity(readingBefore.value, plant.potDepthClass);
  const increase = moistureBefore == null ? 0 : (plant.humidityPercent ?? 0) - moistureBefore;
  return increase >= NOTICED_WATER_INCREASE ? null : "unnoticed";
}

/** Works out the watering report of every plant that has one, by plant. */
export function getWateringReportsByPlantId(
  plants: PlantOverview[],
  snoozesByPlantId: Map<number, PlantSnooze>,
  readingsByPlantId: Map<number, MeasurementPoint[]>,
  now: number = Date.now(),
): Map<number, WateringReport> {
  const reportsByPlantId = new Map<number, WateringReport>();
  plants.forEach((plant) => {
    const report = getWateringReport(plant, snoozesByPlantId.get(plant.id), readingsByPlantId.get(plant.id) ?? [], now);
    if (report) reportsByPlantId.set(plant.id, report);
  });
  return reportsByPlantId;
}
