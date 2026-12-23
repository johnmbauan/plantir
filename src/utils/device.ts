import type { Device } from "@/types";

/** Tells whether a sensor has been calibrated, so its readings can be trusted. */
export function isDeviceCalibrated(device: Device): boolean {
  return device.humidityConfig?.calibratedAt != null;
}
