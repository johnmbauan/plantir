import supabase from "@/supabase";
import type {
  PlantOverview,
  MeasurementPoint,
  PlantSpeciesSummary,
  PlantStatus,
} from "@/types";
import { evaluateAndToastUnlocks } from "@/services/achievementService";
import { deleteImageWithThumbnail, uploadImageWithThumbnail } from "@/services/imageStorageService";
import { PLANT_IMAGES_BUCKET } from "@/utils/imageVariants";
import {
  getEffectiveHumidity,
  isBatteryRechargeNeeded,
  isPotDepthClass,
  isReadingOffline,
  isWateringNeeded,
  type PotDepthClass,
} from "@domain/plantHealth";
import { readSignedInUser } from "@/utils/readSignedInUser";
import { MS_PER_DAY } from "@/utils/time";

// ---------------------------------------------------------------------------
// Raw DB shapes (reflect get_user_plants RPC + history table rows)
// ---------------------------------------------------------------------------

interface RawMeasurement {
  humidityPercentage: number;
  createdAt: string;
}

interface RawSensorConfig {
  minHumidityThreshold: number;
  sleepDurationSeconds: number;
}

interface RawBatteryMeasurement {
  batteryPercent: number;
  createdAt: string;
}

interface RawPlantDevice {
  id: number;
}

interface RawPlantSensor {
  id: number;
  serialNumber: string;
  humidity_sensors_config: RawSensorConfig[];
  humidityPercentage?: number | null;
  humidity_created_at?: string | null;
  batteryPercent?: number | null;
  battery_created_at?: string | null;
}

interface RawPlant {
  id: number;
  name: string;
  imageUrl: string | null;
  createdAt: string;
  is_outdoor?: boolean;
  pot_depth_class?: string | null;
  species_id?: number | null;
  plant_species?: PlantSpeciesSummary | null;
  devices: RawPlantSensor[];
}

/** Gets a stored pot depth as a known class, or null when it is missing or unknown. */
function getPotDepthClass(value: string | null | undefined): PotDepthClass | null {
  return isPotDepthClass(value) ? value : null;
}

/** How many days back the plant page reads moisture and battery, which its longest chart range shows. */
export const PLANT_HISTORY_DAYS = 90;
/** The most rows the database returns for one request, as set by max_rows in supabase/config.toml. */
const ROWS_PER_REQUEST = 1000;

// ---------------------------------------------------------------------------
// Enrichment helpers
// ---------------------------------------------------------------------------

/**
 * Gets a plant's statuses from its latest reading, by the shared plant health rules. A plant with
 * no reading counts as offline.
 */
function getPlantStatuses(
  latestMeasurement: RawMeasurement | null,
  minHumidityThreshold: number,
  sleepDurationSeconds: number,
  potDepthClass: PotDepthClass | null,
): PlantStatus[] {
  if (!latestMeasurement) return ["OFFLINE"];

  const isOffline = isReadingOffline(latestMeasurement.createdAt, sleepDurationSeconds, Date.now());
  const humidity = getEffectiveHumidity(latestMeasurement.humidityPercentage, potDepthClass);
  const needsWater = isWateringNeeded(humidity, minHumidityThreshold);

  if (isOffline && needsWater) return ["OFFLINE", "WATERING_NEEDED"];
  if (isOffline) return ["OFFLINE"];
  if (needsWater) return ["WATERING_NEEDED"];
  return ["HEALTHY"];
}

/** Gets the sensor's latest humidity reading, or null when it has none. */
function getLatestHumidity(device: RawPlantSensor): RawMeasurement | null {
  if (device.humidityPercentage == null || !device.humidity_created_at) return null;
  return {
    humidityPercentage: device.humidityPercentage,
    createdAt: device.humidity_created_at,
  };
}

/** Gets the sensor's latest battery reading, or null when it has none. */
function getLatestBattery(device: RawPlantSensor): RawBatteryMeasurement | null {
  if (device.batteryPercent == null || !device.battery_created_at) return null;
  return {
    batteryPercent: device.batteryPercent,
    createdAt: device.battery_created_at,
  };
}

/**
 * Builds what the app shows about a plant from its database row: its latest reading boosted for
 * the pot depth, its statuses and its sensor.
 */
function buildPlantOverview(plant: RawPlant): PlantOverview {
  const species = plant.plant_species ?? null;

  const potDepthClass = getPotDepthClass(plant.pot_depth_class);
  const humidityDevice = plant.devices?.find((d) => d.humidity_sensors_config?.length > 0);

  if (!humidityDevice) {
    return {
      id: plant.id,
      name: plant.name,
      imageUrl: plant.imageUrl,
      createdAt: plant.createdAt,
      isOutdoor: plant.is_outdoor ?? false,
      potDepthClass,
      speciesId: plant.species_id ?? null,
      species,
      statuses: ["NO_SENSOR"],
      humidityPercent: null,
      rawHumidityPercent: null,
      minHumidityThreshold: null,
      lastMeasuredAt: null,
      deviceId: null,
      serialNumber: null,
      sleepDurationSeconds: null,
      batteryPercent: null,
    };
  }

  const config = humidityDevice.humidity_sensors_config[0];
  const latest = getLatestHumidity(humidityDevice);
  const latestBattery = getLatestBattery(humidityDevice);
  const rawHumidity = latest?.humidityPercentage ?? null;
  const humidityPercent =
    rawHumidity == null ? null : getEffectiveHumidity(rawHumidity, potDepthClass);

  const statuses = getPlantStatuses(
    latest,
    config.minHumidityThreshold,
    config.sleepDurationSeconds,
    potDepthClass,
  );
  if (latestBattery !== null && isBatteryRechargeNeeded(latestBattery.batteryPercent)) {
    statuses.push("RECHARGE_NEEDED");
  }

  return {
    id: plant.id,
    name: plant.name,
    imageUrl: plant.imageUrl,
    createdAt: plant.createdAt,
    isOutdoor: plant.is_outdoor ?? false,
    potDepthClass,
    speciesId: plant.species_id ?? null,
    species,
    statuses,
    humidityPercent,
    rawHumidityPercent: potDepthClass != null ? rawHumidity : null,
    minHumidityThreshold: config.minHumidityThreshold,
    lastMeasuredAt: latest?.createdAt ?? null,
    deviceId: humidityDevice.id,
    serialNumber: humidityDevice.serialNumber,
    sleepDurationSeconds: config.sleepDurationSeconds,
    batteryPercent: latestBattery?.batteryPercent ?? null,
  };
}

/**
 * Sorts plants from the wettest to the driest, then by name, with plants without a reading last.
 * The Sensors plant picker shows plants in this order.
 */
function sortPlantsByHumidity(plants: PlantOverview[]): PlantOverview[] {
  return [...plants].sort((a, b) => {
    if (a.humidityPercent === null && b.humidityPercent === null)
      return a.name.localeCompare(b.name);
    if (a.humidityPercent === null) return 1;
    if (b.humidityPercent === null) return -1;
    if (b.humidityPercent !== a.humidityPercent) return b.humidityPercent - a.humidityPercent;
    return a.name.localeCompare(b.name);
  });
}

/** Reads the signed-in account's plants with their sensors and latest readings, or only the given ones. */
async function fetchUserPlantsRaw(plantIds?: number[]): Promise<RawPlant[]> {
  await readSignedInUser();

  const { data, error } = await supabase.rpc("get_user_plants", {
    p_plant_ids: plantIds ?? null,
  });

  if (error) throw error;
  return (data ?? []) as RawPlant[];
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Reads the signed-in account's plants, sorted from the wettest to the driest. */
export async function fetchPlants(): Promise<PlantOverview[]> {
  const plants = await fetchUserPlantsRaw();
  return sortPlantsByHumidity(plants.map(buildPlantOverview));
}

/** Reads one of the signed-in account's plants, or null when it has no plant with that id. */
export async function fetchPlant(plantId: number): Promise<PlantOverview | null> {
  const [plant] = await fetchUserPlantsRaw([plantId]);
  return plant ? buildPlantOverview(plant) : null;
}

/** Reads the current statuses of the given plants, by plant id. */
export async function fetchPlantStatusesByIds(plantIds: number[]): Promise<Map<number, PlantStatus[]>> {
  if (plantIds.length === 0) return new Map();

  const uniqueIds = [...new Set(plantIds)];
  const plants = await fetchUserPlantsRaw(uniqueIds);

  return new Map(plants.map((plant) => [plant.id, buildPlantOverview(plant).statuses]));
}

/**
 * Reads the soil moisture of the last 14 days for all plants of the signed-in person, oldest first and
 * at most one reading an hour. The values are what the sensors measured, without the pot height correction.
 */
export async function fetchRecentHumidityReadings(): Promise<Map<number, MeasurementPoint[]>> {
  await readSignedInUser();

  const { data, error } = await supabase.rpc("get_recent_humidity_readings");
  if (error) throw error;

  const readingsByPlantId = (data ?? {}) as Record<string, MeasurementPoint[]>;
  return new Map(Object.entries(readingsByPlantId).map(([plantId, readings]) => [Number(plantId), readings]));
}

/** Builds chart points from humidity rows. */
function buildHumidityPoints(rows: RawMeasurement[]): MeasurementPoint[] {
  return rows.map((row) => ({ value: row.humidityPercentage, createdAt: row.createdAt }));
}

/** Holds the readings of a plant's sensors over the last 90 days, oldest first. */
export interface PlantHistory {
  moisture: MeasurementPoint[];
  battery: MeasurementPoint[];
}

/**
 * Reads every row of a reading table for the given sensors since a moment, oldest first.
 * The database returns at most 1,000 rows a request, which an hourly sensor passes in 42 days,
 * so it reads them in parts until a part comes back short.
 */
async function readAllReadingsSince<Row>(
  table: "humidity_measurements" | "battery_measurements",
  columns: string,
  deviceIds: number[],
  since: string,
): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .in("deviceId", deviceIds)
      .gte("createdAt", since)
      .order("createdAt", { ascending: true })
      .range(rows.length, rows.length + ROWS_PER_REQUEST - 1);

    if (error) throw error;
    const part = (data ?? []) as Row[];
    rows.push(...part);
    if (part.length < ROWS_PER_REQUEST) break;
  }
  return rows;
}

/** Reads the moisture and battery readings of a plant's sensors over the last 90 days, oldest first. */
export async function fetchPlantHistory(plantId: number): Promise<PlantHistory> {
  const user = await readSignedInUser();

  const { data: plantData, error: plantError } = await supabase
    .from("plants")
    .select("devices(id)")
    .eq("id", plantId)
    .eq("user_id", user.id)
    .single();

  if (plantError) throw plantError;

  const deviceIds = ((plantData?.devices ?? []) as RawPlantDevice[]).map((device) => device.id);
  if (deviceIds.length === 0) return { moisture: [], battery: [] };

  const since = new Date(Date.now() - PLANT_HISTORY_DAYS * MS_PER_DAY).toISOString();
  const [moistureRows, batteryRows] = await Promise.all([
    readAllReadingsSince<RawMeasurement>("humidity_measurements", "humidityPercentage, createdAt", deviceIds, since),
    readAllReadingsSince<RawBatteryMeasurement>("battery_measurements", "batteryPercent, createdAt", deviceIds, since),
  ]);

  return {
    moisture: buildHumidityPoints(moistureRows),
    battery: batteryRows.map((row) => ({ value: row.batteryPercent, createdAt: row.createdAt })),
  };
}

// ---------------------------------------------------------------------------
// CRUD Operations for Plants Center
// ---------------------------------------------------------------------------

export async function createPlant(
  name: string,
  imageUrl: string | null,
  speciesId?: number | null,
  isOutdoor = false,
  potDepthClass: PotDepthClass | null = null,
) {
  const user = await readSignedInUser();

  const { error } = await supabase
    .from("plants")
    .insert([{
      name,
      imageUrl,
      species_id: speciesId ?? null,
      is_outdoor: isOutdoor,
      pot_depth_class: potDepthClass,
      user_id: user.id,
    }]);

  if (error) throw error;
  void evaluateAndToastUnlocks();
}

export async function updatePlant(
  id: number,
  name: string,
  imageUrl: string | null,
  speciesId?: number | null,
  isOutdoor = false,
  potDepthClass: PotDepthClass | null = null,
) {
  const user = await readSignedInUser();

  const { error } = await supabase
    .from("plants")
    .update({
      name,
      imageUrl,
      species_id: speciesId ?? null,
      is_outdoor: isOutdoor,
      pot_depth_class: potDepthClass,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) throw error;
  void evaluateAndToastUnlocks();
}

export async function deletePlant(id: number) {
  const user = await readSignedInUser();

  const { error } = await supabase.from("plants").delete().eq("id", id).eq("user_id", user.id);
  if (error) throw error;
}

/** Uploads a plant photo and its thumbnail, and gives the photo's public address. */
export async function uploadPlantImage(file: File): Promise<string> {
  return uploadImageWithThumbnail(PLANT_IMAGES_BUCKET, file);
}

/** Deletes a plant photo and its thumbnail; it does nothing for an empty address. */
export async function deletePlantImage(publicUrl: string | null | undefined): Promise<void> {
  await deleteImageWithThumbnail(PLANT_IMAGES_BUCKET, publicUrl);
}
