// Works out which badges an account has earned. It reads the facts from the database first and
// then applies the rules to them without touching the database, so the rules can be tested alone.

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getEffectiveHumidity,
  isBatteryRechargeNeeded,
  isReadingOffline,
  isWateringNeeded,
} from "../_shared/domain/plantHealth.ts";
import {
  BATTERY_RECHARGED_PERCENT,
  CLIENT_EVENT_BADGES,
  HEALTHY_STREAK_BADGES,
  getAlertWaitMs,
  getJoinedHumidityConfig,
  isComebackWatering,
  isProfileComplete,
  isQuickWatering,
} from "../_shared/badgeRules.ts";
import type { DeviceRow, GardenProgress } from "./achievementTypes.ts";

/** Holds how many monitored plants all_green_no_envy needs. */
const ALL_GREEN_MIN_MONITORED_PLANTS = 2;

/** Holds how many plants accidental_collector needs. */
const COLLECTOR_MIN_PLANTS = 4;

/** Holds how many plants with a photo influencer_garden needs. */
const INFLUENCER_MIN_PHOTOS = 3;

/** Holds how many battery readings the recharge check looks back over, newest first. */
const BATTERY_HISTORY_LIMIT = 500;

/** Holds the facts about one account that decide which badges it has earned. */
export interface BadgeFacts {
  plantCount: number;
  plantWithSpeciesCount: number;
  plantWithPhotoCount: number;
  sensorCount: number;
  linkedSensorCount: number;
  calibratedSensorCount: number;
  wateringAlertWaitsMs: number[];
  resolvedOfflineAlertCount: number;
  hasRechargedBattery: boolean;
  monitoredPlantCount: number;
  /** Holds whether every sensor linked to a plant shows a healthy plant; false when none is. */
  areAllMonitoredPlantsHealthy: boolean;
  isProfileComplete: boolean;
  clientEvents: Record<string, unknown>;
  healthyStreakDays: number;
}

/** Holds how many plants have a sensor and whether all of them are healthy right now. */
export interface MonitoredPlantHealth {
  monitoredPlantCount: number;
  areAllHealthy: boolean;
}

/**
 * Tells whether a plant is healthy at the given point in time, by the same rules the dashboard
 * uses. A plant is healthy when its sensor is online and the plant does not need water, judged
 * on the humidity boosted for its pot depth.
 */
function isPlantHealthy(args: {
  rawHumidityPercent: number | null;
  potDepthClass: string | null;
  measuredAt: string | null;
  threshold: number;
  sleepDurationSeconds: number;
  nowMs: number;
}): boolean {
  if (args.rawHumidityPercent == null) return false;
  if (isReadingOffline(args.measuredAt, args.sleepDurationSeconds, args.nowMs)) return false;
  const effectiveHumidity = getEffectiveHumidity(args.rawHumidityPercent, args.potDepthClass);
  return !isWateringNeeded(effectiveHumidity, args.threshold);
}

/** Builds a lookup from plant id to the plant's pot depth class. */
function buildPotDepthByPlantId(
  plants: Array<{ id: number; pot_depth_class?: string | null }>,
): Map<number, string | null> {
  return new Map(plants.map((plant) => [Number(plant.id), plant.pot_depth_class ?? null]));
}

/** Counts the different plants that the sensors are linked to. */
function countMonitoredPlants(linkedSensors: DeviceRow[]): number {
  return new Set(linkedSensors.map((sensor) => sensor.plantId)).size;
}

/**
 * Tells whether any sensor's battery climbed back above the recharged level after it needed
 * recharging. The readings must be in the order they were taken.
 */
function hasAnyBatteryBeenRecharged(
  readings: Array<{ deviceId: number; batteryPercent: number }>,
): boolean {
  const sensorsThatNeededRecharge = new Set<number>();
  for (const reading of readings) {
    const deviceId = Number(reading.deviceId);
    const percent = Number(reading.batteryPercent);
    if (isBatteryRechargeNeeded(percent)) sensorsThatNeededRecharge.add(deviceId);
    else if (sensorsThatNeededRecharge.has(deviceId) && percent > BATTERY_RECHARGED_PERCENT) return true;
  }
  return false;
}

/** Reads a sensor's latest humidity reading, or null when it has none. */
async function readLatestHumidityReading(
  admin: SupabaseClient,
  deviceId: number,
): Promise<{ humidityPercentage: number; createdAt: string } | null> {
  const { data, error } = await admin
    .from("humidity_measurements")
    .select("humidityPercentage, createdAt")
    .eq("deviceId", deviceId)
    .order("createdAt", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/**
 * Reads the latest reading of each sensor linked to a plant and tells whether every one shows a
 * healthy plant. It stops at the first that does not, so it reads no more than it must.
 */
async function areLinkedSensorsHealthy(
  admin: SupabaseClient,
  linkedSensors: DeviceRow[],
  potDepthByPlantId: Map<number, string | null>,
  nowMs: number,
): Promise<boolean> {
  for (const sensor of linkedSensors) {
    const config = getJoinedHumidityConfig(sensor.humidity_sensors_config);
    if (!config) return false;
    const latest = await readLatestHumidityReading(admin, sensor.id);
    const isHealthy = isPlantHealthy({
      rawHumidityPercent: latest?.humidityPercentage ?? null,
      potDepthClass: potDepthByPlantId.get(Number(sensor.plantId)) ?? null,
      measuredAt: latest?.createdAt ?? null,
      threshold: config.minHumidityThreshold,
      sleepDurationSeconds: config.sleepDurationSeconds,
      nowMs,
    });
    if (!isHealthy) return false;
  }
  return true;
}

/** Reads whether any of the sensors' batteries was recharged, looking at their recent readings. */
async function readHasRechargedBattery(admin: SupabaseClient, deviceIds: number[]): Promise<boolean> {
  if (deviceIds.length === 0) return false;
  const { data, error } = await admin
    .from("battery_measurements")
    .select("deviceId, batteryPercent, createdAt")
    .in("deviceId", deviceIds)
    .order("createdAt", { ascending: false })
    .limit(BATTERY_HISTORY_LIMIT);
  if (error) throw error;
  // The query keeps the newest readings, and the check walks them oldest first.
  return hasAnyBatteryBeenRecharged([...(data ?? [])].reverse());
}

/**
 * Reads everything that decides an account's badges. Most queries run at once; the battery and
 * humidity readings follow because they need the list of sensors.
 */
export async function readBadgeFacts(
  admin: SupabaseClient,
  userId: string,
  progress: GardenProgress,
): Promise<BadgeFacts> {
  const nowMs = Date.now();

  const [
    { data: plants, error: plantsError },
    { data: devices, error: devicesError },
    { data: profile, error: profileError },
    { data: wateringAlerts, error: wateringError },
    { data: offlineAlerts, error: offlineError },
  ] = await Promise.all([
    admin.from("plants").select("id, imageUrl, species_id, pot_depth_class").eq("user_id", userId),
    admin
      .from("devices")
      .select(
        "id, plantId, humidity_sensors_config(calibrated_at, minHumidityThreshold, sleepDurationSeconds)",
      )
      .eq("user_id", userId),
    admin.from("profiles").select("nickname, avatar_url").eq("user_id", userId).maybeSingle(),
    admin
      .from("notifications")
      .select("created_at, resolved_at")
      .eq("user_id", userId)
      .eq("type", "watering")
      .not("resolved_at", "is", null)
      .limit(100),
    admin
      .from("notifications")
      .select("id")
      .eq("user_id", userId)
      .eq("type", "offline")
      .not("resolved_at", "is", null)
      .limit(1),
  ]);

  if (plantsError) throw plantsError;
  if (devicesError) throw devicesError;
  if (profileError) throw profileError;
  if (wateringError) throw wateringError;
  if (offlineError) throw offlineError;

  const plantRows = plants ?? [];
  const sensorRows = (devices ?? []) as DeviceRow[];
  const linkedSensors = sensorRows.filter((sensor) => sensor.plantId != null);
  const monitoredPlantCount = countMonitoredPlants(linkedSensors);

  const hasRechargedBattery = await readHasRechargedBattery(
    admin,
    sensorRows.map((sensor) => sensor.id),
  );
  // The health check reads one row per sensor, so it only runs when the badge is in reach.
  const areAllMonitoredPlantsHealthy =
    monitoredPlantCount >= ALL_GREEN_MIN_MONITORED_PLANTS &&
    (await areLinkedSensorsHealthy(admin, linkedSensors, buildPotDepthByPlantId(plantRows), nowMs));

  return {
    plantCount: plantRows.length,
    plantWithSpeciesCount: plantRows.filter((plant) => plant.species_id != null).length,
    plantWithPhotoCount: plantRows.filter((plant) => plant.imageUrl != null).length,
    sensorCount: sensorRows.length,
    linkedSensorCount: linkedSensors.length,
    calibratedSensorCount: sensorRows.filter(
      (sensor) => getJoinedHumidityConfig(sensor.humidity_sensors_config)?.calibrated_at != null,
    ).length,
    wateringAlertWaitsMs: (wateringAlerts ?? [])
      .map(getAlertWaitMs)
      .filter((waitMs): waitMs is number => waitMs != null),
    resolvedOfflineAlertCount: (offlineAlerts ?? []).length,
    hasRechargedBattery,
    monitoredPlantCount,
    areAllMonitoredPlantsHealthy,
    isProfileComplete: isProfileComplete(profile),
    clientEvents: progress.client_events ?? {},
    healthyStreakDays: progress.healthy_streak_days ?? 0,
  };
}

/**
 * Gets the keys of every badge the facts earn, whether or not the account already holds it. The
 * caller leaves out the ones already earned.
 */
export function getEligibleBadgeKeys(facts: BadgeFacts): string[] {
  const keys: string[] = [];
  const hasPlant = facts.plantCount > 0;
  const hasLinkedSensor = facts.linkedSensorCount > 0;
  const hasCalibratedSensor = facts.calibratedSensorCount > 0;

  if (hasPlant) keys.push("hello_my_name_is");
  if (facts.sensorCount > 0) keys.push("stalking_fern_legally");
  if (hasLinkedSensor) keys.push("matchmaker_of_moisture");
  if (hasCalibratedSensor) keys.push("dirt_whisperer_initiate");
  if (hasPlant && hasLinkedSensor && hasCalibratedSensor) keys.push("fully_rooted_not_emotionally");

  if (facts.wateringAlertWaitsMs.some(isQuickWatering)) keys.push("hydration_hero");
  if (facts.resolvedOfflineAlertCount > 0) keys.push("back_from_the_mulch");
  if (facts.hasRechargedBattery) keys.push("juice_box_refiller");
  if (facts.monitoredPlantCount >= ALL_GREEN_MIN_MONITORED_PLANTS && facts.areAllMonitoredPlantsHealthy) {
    keys.push("all_green_no_envy");
  }

  if (facts.plantCount >= COLLECTOR_MIN_PLANTS) keys.push("accidental_collector");
  if (facts.plantWithSpeciesCount > 0) keys.push("latin_name_dropper");
  if (facts.plantWithPhotoCount >= INFLUENCER_MIN_PHOTOS) keys.push("influencer_garden");
  if (facts.isProfileComplete) keys.push("face_of_the_garden");

  for (const badge of CLIENT_EVENT_BADGES) {
    if (facts.clientEvents[badge.eventKey] === true) keys.push(badge.achievementKey);
  }
  for (const badge of HEALTHY_STREAK_BADGES) {
    if (facts.healthyStreakDays >= badge.minStreakDays) keys.push(badge.achievementKey);
  }
  if (facts.wateringAlertWaitsMs.some(isComebackWatering)) keys.push("the_comeback_kid");

  return keys;
}

/**
 * Finds how many of an account's plants have a sensor and whether every one of them is healthy
 * right now. The daily streak job uses the count to skip accounts with nothing to watch.
 */
export async function findMonitoredPlantHealth(
  admin: SupabaseClient,
  userId: string,
): Promise<MonitoredPlantHealth> {
  const [{ data: devices, error }, { data: plants, error: plantsError }] = await Promise.all([
    admin
      .from("devices")
      .select("id, plantId, humidity_sensors_config(minHumidityThreshold, sleepDurationSeconds)")
      .eq("user_id", userId)
      .not("plantId", "is", null),
    admin.from("plants").select("id, pot_depth_class").eq("user_id", userId),
  ]);
  if (error) throw error;
  if (plantsError) throw plantsError;

  const linkedSensors = ((devices ?? []) as DeviceRow[]).filter((sensor) => sensor.plantId != null);
  const monitoredPlantCount = countMonitoredPlants(linkedSensors);
  if (monitoredPlantCount === 0) return { monitoredPlantCount, areAllHealthy: false };

  const areAllHealthy = await areLinkedSensorsHealthy(
    admin,
    linkedSensors,
    buildPotDepthByPlantId(plants ?? []),
    Date.now(),
  );
  return { monitoredPlantCount, areAllHealthy };
}
