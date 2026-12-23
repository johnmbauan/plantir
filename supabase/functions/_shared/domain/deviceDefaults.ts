// Holds the settings a new sensor starts with, whether it was added in the app or paired from
// the device. The web app and the Edge Functions both import this file.

/**
 * Holds the starting humidity settings of a new sensor:
 * - `airValue` and `waterValue` are raw readings of a FireBeetle ESP32 board, which reads 0–4095.
 * - `sleepDurationSeconds` is how long the sensor sleeps between readings.
 */
export const DEFAULT_HUMIDITY_CONFIG = {
  minHumidityThreshold: 15,
  airValue: 2400,
  waterValue: 850,
  sleepDurationSeconds: 8 * 60 * 60,
} as const;
