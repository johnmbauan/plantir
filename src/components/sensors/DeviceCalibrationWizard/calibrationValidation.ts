/**
 * The lowest and highest raw values each calibration step accepts. The dry range starts at 2000
 * because one of our probes reads 2169 in open air, well below the usual 2650.
 */
export const ACCEPTED_CALIBRATION_RANGES = {
  dry: { min: 2000, max: 3000 },
  wet: { min: 600, max: 1300 },
} as const;

/** Which reading a calibration step is waiting for: the tip in open air, or the tip in water. */
export type CalibrationTarget = keyof typeof ACCEPTED_CALIBRATION_RANGES;

/**
 * Where a reading sits compared with the range the step accepts. The sensor's raw value rises as
 * the tip gets drier, so a value above the range is "tooDry" and one below it is "tooWet".
 */
export type ReadingOffset = "tooDry" | "tooWet" | "inRange";

/** The raw value shown at the "In air" end of the gauge: the driest reading calibration accepts. */
const GAUGE_AIR_END = ACCEPTED_CALIBRATION_RANGES.dry.max;
/** The raw value shown at the "In water" end of the gauge: the wettest reading calibration accepts. */
const GAUGE_WATER_END = ACCEPTED_CALIBRATION_RANGES.wet.min;

export function isValidDryReading(value: number): boolean {
  return getReadingOffset("dry", value) === "inRange";
}

export function isValidWetReading(value: number): boolean {
  return getReadingOffset("wet", value) === "inRange";
}

/** Works out whether a reading is too dry, too wet or inside the range the step accepts. */
export function getReadingOffset(target: CalibrationTarget, rawValue: number): ReadingOffset {
  const acceptedRange = ACCEPTED_CALIBRATION_RANGES[target];
  if (rawValue > acceptedRange.max) return "tooDry";
  if (rawValue < acceptedRange.min) return "tooWet";
  return "inRange";
}

/** Works out how far a reading sits along the gauge, from 0 (in air) to 100 (in water). */
export function getWaterGaugePercent(rawValue: number): number {
  const percent = ((GAUGE_AIR_END - rawValue) / (GAUGE_AIR_END - GAUGE_WATER_END)) * 100;
  return Math.min(100, Math.max(0, percent));
}

/** Works out which stretch of the gauge, in percent from the air end, the step accepts. */
export function getTargetZonePercents(target: CalibrationTarget): { start: number; end: number } {
  const acceptedRange = ACCEPTED_CALIBRATION_RANGES[target];
  return {
    start: getWaterGaugePercent(acceptedRange.max),
    end: getWaterGaugePercent(acceptedRange.min),
  };
}
