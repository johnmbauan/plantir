export const CALIBRATION_IDEAL = { dry: 2650, wet: 950 } as const;
export const CALIBRATION_TOLERANCE = 350;

/** Which reading a calibration step is waiting for: the tip in open air, or the tip in water. */
export type CalibrationTarget = keyof typeof CALIBRATION_IDEAL;

/**
 * Where a reading sits compared with the range the step accepts. The sensor's raw value rises as
 * the tip gets drier, so a value above the range is "tooDry" and one below it is "tooWet".
 */
export type ReadingOffset = "tooDry" | "tooWet" | "inRange";

/** The raw value shown at the "In air" end of the gauge: the driest reading calibration accepts. */
const GAUGE_AIR_END = CALIBRATION_IDEAL.dry + CALIBRATION_TOLERANCE;
/** The raw value shown at the "In water" end of the gauge: the wettest reading calibration accepts. */
const GAUGE_WATER_END = CALIBRATION_IDEAL.wet - CALIBRATION_TOLERANCE;

function isWithinTolerance(value: number, ideal: number): boolean {
  return Math.abs(value - ideal) <= CALIBRATION_TOLERANCE;
}

export function isValidDryReading(value: number): boolean {
  return isWithinTolerance(value, CALIBRATION_IDEAL.dry);
}

export function isValidWetReading(value: number): boolean {
  return isWithinTolerance(value, CALIBRATION_IDEAL.wet);
}

/** Works out whether a reading is too dry, too wet or inside the range the step accepts. */
export function getReadingOffset(target: CalibrationTarget, rawValue: number): ReadingOffset {
  const ideal = CALIBRATION_IDEAL[target];
  if (rawValue > ideal + CALIBRATION_TOLERANCE) return "tooDry";
  if (rawValue < ideal - CALIBRATION_TOLERANCE) return "tooWet";
  return "inRange";
}

/** Works out how far a reading sits along the gauge, from 0 (in air) to 100 (in water). */
export function getWaterGaugePercent(rawValue: number): number {
  const percent = ((GAUGE_AIR_END - rawValue) / (GAUGE_AIR_END - GAUGE_WATER_END)) * 100;
  return Math.min(100, Math.max(0, percent));
}

/** Works out which stretch of the gauge, in percent from the air end, the step accepts. */
export function getTargetZonePercents(target: CalibrationTarget): { start: number; end: number } {
  const ideal = CALIBRATION_IDEAL[target];
  return {
    start: getWaterGaugePercent(ideal + CALIBRATION_TOLERANCE),
    end: getWaterGaugePercent(ideal - CALIBRATION_TOLERANCE),
  };
}
