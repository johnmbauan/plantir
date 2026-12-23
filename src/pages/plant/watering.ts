import type { MeasurementPoint } from "@/types";
import { MS_PER_DAY } from "@/utils/time";

/** Minimum absolute humidity rise (percentage points) that counts as a watering event. */
export const WATERING_HUMIDITY_INCREASE = 30;

/**
 * Finds when a plant was watered, from moisture readings sorted oldest first, and lists the times oldest first.
 * A watering is an increase of at least {@link WATERING_HUMIDITY_INCREASE} percentage points
 * between consecutive readings.
 */
export function findWateringTimes(points: MeasurementPoint[]): string[] {
  const wateringTimes: string[] = [];

  for (let i = 1; i < points.length; i++) {
    if (points[i].value - points[i - 1].value >= WATERING_HUMIDITY_INCREASE) {
      wateringTimes.push(points[i].createdAt);
    }
  }

  return wateringTimes;
}

/** Works out how many days usually pass between waterings, as the average gap. Null with fewer than two waterings. */
export function getAverageDaysBetweenWaterings(wateringTimes: string[]): number | null {
  if (wateringTimes.length < 2) return null;
  const first = new Date(wateringTimes[0]).getTime();
  const last = new Date(wateringTimes[wateringTimes.length - 1]).getTime();
  return (last - first) / (wateringTimes.length - 1) / MS_PER_DAY;
}
