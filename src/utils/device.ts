import type { Device } from "@/types";

/**
 * Says why a sensor should be calibrated:
 * - "never": it was never calibrated, so it still uses the default values.
 * - "expired": its last calibration is a year old or more, and the probe may have drifted since.
 */
export type CalibrationDueReason = "never" | "expired";

/** How many years a calibration is trusted. A probe slowly drifts as it ages in the soil. */
const CALIBRATION_LIFETIME_YEARS = 1;

/**
 * Works out why a sensor should be calibrated at the given time.
 * Returns null when its calibration is less than a year old.
 */
export function getCalibrationDueReason(device: Device, nowMs: number): CalibrationDueReason | null {
  const calibratedAt = device.humidityConfig?.calibratedAt;
  if (calibratedAt == null) return "never";

  const calibrationExpiresAt = new Date(calibratedAt);
  calibrationExpiresAt.setUTCFullYear(calibrationExpiresAt.getUTCFullYear() + CALIBRATION_LIFETIME_YEARS);
  return nowMs >= calibrationExpiresAt.getTime() ? "expired" : null;
}
