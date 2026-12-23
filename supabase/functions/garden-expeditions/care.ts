// Grants care bond points: each unlocked creature gains points for every piece of care that
// earned its badge, and every creature gains points when the garden reaches a new tier.

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  CARE_BOND_POINTS,
  MILESTONE_BOND_POINTS,
  getGardenTierId,
} from "../_shared/domain/gardenCatalog.ts";
import {
  CLIENT_EVENT_BADGES,
  HEALTHY_STREAK_BADGES,
  getAlertWaitMs,
  getJoinedHumidityConfig,
  isComebackWatering,
  isProfileComplete,
  isQuickWatering,
  type ProfileBadgeFields,
} from "../_shared/badgeRules.ts";
import { applyBondGrants, type BondGrant } from "./bonds.ts";

/** Holds the account rows that the care grants are worked out from. */
export interface CareRecords {
  plants: Array<{ id: number; imageUrl: string | null; species_id: number | null }>;
  devices: Array<{
    id: number;
    plantId: number | null;
    humidity_sensors_config: { calibrated_at?: string | null } | Array<{ calibrated_at?: string | null }> | null;
  }>;
  profile: ProfileBadgeFields | null;
  resolvedWateringAlerts: Array<{ id: string; created_at: string | null; resolved_at: string | null }>;
  resolvedOfflineAlerts: Array<{ id: string }>;
  clientEvents: Record<string, unknown>;
  healthyStreakDays: number;
}

/** Holds a garden tier that has not been celebrated yet and the points it gives every creature. */
export interface MilestoneCelebration {
  tier: number;
  grants: BondGrant[];
}

/** Builds a care grant for one badge, one reason and the record that earned it. */
function buildCareGrant(achievementKey: string, reasonCode: string, subjectId: string): BondGrant {
  return { achievementKey, points: CARE_BOND_POINTS, source: "care", reasonCode, subjectId };
}

/**
 * Builds the care grants that the records earn for the unlocked creatures. Each grant names the
 * record that earned it, so a record earns its points only once.
 */
export function buildCareGrants(records: CareRecords, unlocked: ReadonlySet<string>): BondGrant[] {
  const grants: BondGrant[] = [];
  const addGrant = (achievementKey: string, reasonCode: string, subjectId: string) => {
    if (unlocked.has(achievementKey)) grants.push(buildCareGrant(achievementKey, reasonCode, subjectId));
  };

  for (const plant of records.plants) {
    addGrant("hello_my_name_is", "care_plant", String(plant.id));
    if (plant.species_id) addGrant("latin_name_dropper", "care_species", String(plant.id));
    if (plant.imageUrl) addGrant("influencer_garden", "care_photo", String(plant.id));
  }

  for (const device of records.devices) {
    addGrant("stalking_fern_legally", "care_device", String(device.id));
    if (device.plantId) addGrant("matchmaker_of_moisture", "care_link", String(device.id));
    if (getJoinedHumidityConfig(device.humidity_sensors_config)?.calibrated_at) {
      addGrant("dirt_whisperer_initiate", "care_calibration", String(device.id));
    }
  }

  for (const alert of records.resolvedWateringAlerts) {
    const waitMs = getAlertWaitMs(alert);
    if (waitMs == null) continue;
    if (isQuickWatering(waitMs)) addGrant("hydration_hero", "care_watering", String(alert.id));
    if (isComebackWatering(waitMs)) addGrant("the_comeback_kid", "care_comeback", String(alert.id));
  }

  for (const alert of records.resolvedOfflineAlerts) {
    addGrant("back_from_the_mulch", "care_offline", String(alert.id));
  }

  for (const badge of CLIENT_EVENT_BADGES) {
    if (records.clientEvents[badge.eventKey] === true) addGrant(badge.achievementKey, badge.careReasonCode, "once");
  }

  if (isProfileComplete(records.profile)) addGrant("face_of_the_garden", "care_profile", "once");

  const streak = records.healthyStreakDays;
  for (const badge of HEALTHY_STREAK_BADGES) {
    if (streak >= badge.minStreakDays) addGrant(badge.achievementKey, "care_healthy", `streak-${streak}`);
  }
  if (streak >= 1) addGrant("all_green_no_envy", "care_healthy", "healthy-once");

  return grants;
}

/**
 * Builds the celebration for a garden tier the account reached but has not celebrated yet, giving
 * every unlocked creature milestone points. It gives null when there is no new tier.
 */
export function buildMilestoneCelebration(
  unlocked: ReadonlySet<string>,
  lastCelebratedTier: number,
): MilestoneCelebration | null {
  const tier = getGardenTierId(unlocked.size);
  if (tier <= lastCelebratedTier) return null;
  const grants: BondGrant[] = [...unlocked].map((achievementKey) => ({
    achievementKey,
    points: MILESTONE_BOND_POINTS,
    source: "milestone",
    reasonCode: "milestone",
    subjectId: `tier-${tier}`,
  }));
  return { tier, grants };
}

/**
 * Reads the account rows the care grants are worked out from. Care points are a bonus, so a read
 * that fails counts as having no rows instead of failing the garden bootstrap.
 */
async function readCareRecords(admin: SupabaseClient, userId: string): Promise<CareRecords> {
  const [
    { data: plants },
    { data: devices },
    { data: profile },
    { data: watering },
    { data: offline },
    { data: progress },
  ] = await Promise.all([
    admin.from("plants").select('id, "imageUrl", species_id').eq("user_id", userId),
    admin
      .from("devices")
      .select("id, plantId, humidity_sensors_config(calibrated_at)")
      .eq("user_id", userId),
    admin.from("profiles").select("nickname, avatar_url").eq("user_id", userId).maybeSingle(),
    admin
      .from("notifications")
      .select("id, created_at, resolved_at")
      .eq("user_id", userId)
      .eq("type", "watering")
      .not("resolved_at", "is", null)
      .limit(50),
    admin
      .from("notifications")
      .select("id")
      .eq("user_id", userId)
      .eq("type", "offline")
      .not("resolved_at", "is", null)
      .limit(20),
    admin
      .from("user_garden_progress")
      .select("client_events, healthy_streak_days")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  return {
    plants: plants ?? [],
    devices: devices ?? [],
    profile: profile ?? null,
    resolvedWateringAlerts: watering ?? [],
    resolvedOfflineAlerts: offline ?? [],
    clientEvents: progress?.client_events ?? {},
    healthyStreakDays: Number(progress?.healthy_streak_days ?? 0),
  };
}

/**
 * Grants the care and milestone bond points the account has earned since the last time, and
 * records a newly reached garden tier as celebrated.
 */
export async function grantCareBonds(admin: SupabaseClient, userId: string): Promise<void> {
  const { data: unlocks } = await admin
    .from("user_achievements")
    .select("achievement_key")
    .eq("user_id", userId);
  const unlocked = new Set((unlocks ?? []).map((row) => String(row.achievement_key)));
  if (unlocked.size === 0) return;

  const [records, { data: sanctuary }] = await Promise.all([
    readCareRecords(admin, userId),
    admin.from("user_sanctuary").select("last_celebrated_tier").eq("user_id", userId).maybeSingle(),
  ]);

  const grants = buildCareGrants(records, unlocked);
  const celebration = buildMilestoneCelebration(unlocked, sanctuary?.last_celebrated_tier ?? 0);
  if (celebration) {
    grants.push(...celebration.grants);
    await admin.from("user_sanctuary").upsert({
      user_id: userId,
      last_celebrated_tier: celebration.tier,
      updated_at: new Date().toISOString(),
    });
  }

  await applyBondGrants(admin, userId, grants);
}
