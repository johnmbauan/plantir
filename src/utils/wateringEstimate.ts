import type { MeasurementPoint } from "@/types";

const MS_PER_DAY = 86_400_000;

/** A shorter stretch of drying says too little about how fast a plant dries. */
const MIN_DAYS_OF_DRYING = 3;

/** A rise of this many percentage points between two readings means that water was added. */
const ADDED_WATER_INCREASE = 10;

/** Soil that loses less than this many percentage points a day is not drying in a way we can project. */
const MIN_DRYING_PER_DAY = 0.3;

/** Splits readings, oldest first, into stretches in which no water was added. */
function splitAtWaterings(readings: MeasurementPoint[]): MeasurementPoint[][] {
  const stretches: MeasurementPoint[][] = [];

  readings.forEach((reading, index) => {
    const previous = readings[index - 1];
    if (!previous || reading.value - previous.value >= ADDED_WATER_INCREASE) stretches.push([]);
    stretches[stretches.length - 1].push(reading);
  });

  return stretches;
}

/** Works out how many percentage points a day a stretch loses, with a straight line through all its readings. */
function getDryingPerDay(stretch: MeasurementPoint[]): number {
  const days = stretch.map((reading) => new Date(reading.createdAt).getTime() / MS_PER_DAY);
  const meanDay = days.reduce((sum, day) => sum + day, 0) / days.length;
  const meanValue = stretch.reduce((sum, reading) => sum + reading.value, 0) / stretch.length;

  const covariance = stretch.reduce((sum, reading, i) => sum + (days[i] - meanDay) * (reading.value - meanValue), 0);
  const variance = days.reduce((sum, day) => sum + (day - meanDay) ** 2, 0);
  return -covariance / variance;
}

function isLongEnough(stretch: MeasurementPoint[]): boolean {
  const first = new Date(stretch[0].createdAt).getTime();
  const last = new Date(stretch[stretch.length - 1].createdAt).getTime();
  return last - first >= MIN_DAYS_OF_DRYING * MS_PER_DAY;
}

/**
 * Estimates in how many days the soil dries down to the alert level.
 * It uses the drying speed since the last watering. Just after a watering that says too little yet, so it
 * uses the speed before it. Returns null when no stretch is long enough or the soil is not drying.
 *
 * The readings must be oldest first, and on the same scale as the threshold.
 */
export function estimateDaysLeft(
  readings: MeasurementPoint[],
  threshold: number,
  now: number = Date.now(),
): number | null {
  const latest = readings[readings.length - 1];
  const stretch = splitAtWaterings(readings).filter(isLongEnough).pop();
  if (!latest || !stretch) return null;

  const dryingPerDay = getDryingPerDay(stretch);
  if (dryingPerDay < MIN_DRYING_PER_DAY) return null;

  const daysSinceLatest = (now - new Date(latest.createdAt).getTime()) / MS_PER_DAY;
  return Math.max(0, (latest.value - threshold) / dryingPerDay - daysSinceLatest);
}
