import type { PotDepthClass } from "@domain/plantHealth";

/**
 * Holds what the app can say about a plant right now:
 * - OFFLINE: the plant has a sensor, but the sensor stopped reporting or never reported.
 * - NO_SENSOR: no sensor is assigned, so nothing is broken and nothing is known.
 */
export type PlantStatus =
  | "HEALTHY"
  | "WATERING_NEEDED"
  | "OFFLINE"
  | "RECHARGE_NEEDED"
  | "NO_SENSOR";
export type HistoryRange = "7d" | "14d" | "30d" | "90d";

export type DeviceType = "humidity";

export interface HumidityConfig {
  id: number;
  deviceId: number;
  minHumidityThreshold: number;
  airValue: number;
  waterValue: number;
  sleepDurationSeconds: number;
  calibrationModeStartedAt: string | null;
  calibratedAt?: string | null;
}

export interface CalibrationReading {
  id: number;
  deviceId: number;
  rawValue: number;
  createdAt: string;
}

export interface Device {
  id: number;
  serialNumber: string;
  plantId: number | null;
  plantName: string | null;
  type: DeviceType;
  humidityConfig: HumidityConfig | null;
}

/** Holds what the app shows about a plant: its photo, species, sensor, latest reading and statuses. */
export interface PlantOverview {
  id: number;
  name: string;
  imageUrl: string | null;
  createdAt: string;
  isOutdoor: boolean;
  potDepthClass: PotDepthClass | null;
  speciesId?: number | null;
  species?: PlantSpeciesSummary | null;
  statuses: PlantStatus[];
  minHumidityThreshold: number | null;
  lastMeasuredAt: string | null;
  deviceId: number | null;
  serialNumber: string | null;
  sleepDurationSeconds: number | null;
  /** Effective humidity used on the dashboard and for watering status. */
  humidityPercent: number | null;
  /** Raw probe reading; set when a pot depth class adjusts the displayed %. */
  rawHumidityPercent: number | null;
  batteryPercent: number | null;
}

/** Holds a species' care advice: light, soil, watering, feeding and pruning. */
export interface SpeciesCare {
  sunlight: string | null;
  soil: string | null;
  watering: string | null;
  fertilization: string | null;
  pruning: string | null;
}

/** Holds what the plant list shows about a plant's species. */
export interface PlantSpeciesSummary extends SpeciesCare {
  id: number;
  source: string;
  sourceSpeciesId: string;
  scientificName: string | null;
  displayName: string | null;
  imageUrl: string | null;
  minSoilMoisture: number | null;
  maxSoilMoisture: number | null;
  minTemperatureCelsius: number | null;
  maxTemperatureCelsius: number | null;
}

/** Holds everything the species cache stores about a species. */
export interface PlantSpecies extends PlantSpeciesSummary {
  commonNames: string[];
  minEnvHumidity: number | null;
  maxEnvHumidity: number | null;
  sourceUpdatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MeasurementPoint {
  value: number;
  createdAt: string;
}

/** Holds a paused watering reminder: why it was paused, when, and until when. */
export interface PlantSnooze {
  reason: "later" | "watered";
  snoozedAt: string;
  snoozedUntil: string;
}

export interface PairingBundle {
  tokenId: string;
  bundle: string;
  expiresAt: string;
}

export interface PairingPollResult {
  used: boolean;
  failed: boolean;
  failureReason?: string;
  deviceId?: number;
  serialNumber?: string;
}
