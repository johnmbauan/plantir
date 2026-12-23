// Holds the badge rules that both the badge check (garden-achievements) and the care bonds
// (garden-expeditions) apply, so the two always agree on what earns a badge.

import type { ClientEventKey } from "./domain/clientEvents.ts";

const MS_PER_HOUR = 60 * 60 * 1000;

/** Holds the longest wait, from a watering alert to its watering, that earns hydration_hero. */
const QUICK_WATERING_MAX_WAIT_MS = 48 * MS_PER_HOUR;

/** Holds the shortest wait, from a watering alert to its watering, that earns the_comeback_kid. */
const COMEBACK_WATERING_MIN_WAIT_MS = 72 * MS_PER_HOUR;

/**
 * Holds the battery percentage a sensor must climb above, after it needed recharging, to earn
 * juice_box_refiller.
 */
export const BATTERY_RECHARGED_PERCENT = 20;

/** Holds a badge that a client event earns, and the reason its care bonds record. */
export interface ClientEventBadge {
  achievementKey: string;
  eventKey: ClientEventKey;
  careReasonCode: string;
}

/**
 * Lists the badges that a client event earns. The care reason codes are stored with each bond
 * event, so they must not change.
 */
export const CLIENT_EVENT_BADGES: readonly ClientEventBadge[] = [
  {
    achievementKey: "plant_texted_back",
    eventKey: "notification_settings_saved",
    careReasonCode: "care_notifications",
  },
  { achievementKey: "cloud_oracle", eventKey: "weather_city_set", careReasonCode: "care_weather" },
  { achievementKey: "inbox_compost", eventKey: "inbox_cleared", careReasonCode: "care_inbox" },
  { achievementKey: "time_traveler", eventKey: "viewed_30d_history", careReasonCode: "care_history" },
  { achievementKey: "midnight_mulcher", eventKey: "alert_hour_visit", careReasonCode: "care_history" },
];

/** Holds a badge that a run of healthy days earns, and how many days it needs. */
export interface HealthyStreakBadge {
  achievementKey: string;
  minStreakDays: number;
}

/** Lists the badges that a run of days with every monitored plant healthy earns. */
export const HEALTHY_STREAK_BADGES: readonly HealthyStreakBadge[] = [
  { achievementKey: "seven_days_without_drama", minStreakDays: 7 },
  { achievementKey: "photosynthesis_stan", minStreakDays: 30 },
];

/** Holds the two times of a resolved alert row, as the notifications table stores them. */
export interface ResolvedAlertTimes {
  created_at: string | null;
  resolved_at: string | null;
}

/**
 * Gets how long a watering alert waited before it was resolved, in milliseconds. It gives null
 * when either time is missing.
 */
export function getAlertWaitMs(alert: ResolvedAlertTimes): number | null {
  if (!alert.created_at || !alert.resolved_at) return null;
  return new Date(alert.resolved_at).getTime() - new Date(alert.created_at).getTime();
}

/** Tells whether a plant was watered soon enough after its alert to earn hydration_hero. */
export function isQuickWatering(waitMs: number): boolean {
  return waitMs >= 0 && waitMs <= QUICK_WATERING_MAX_WAIT_MS;
}

/** Tells whether a plant was watered late enough after its alert to earn the_comeback_kid. */
export function isComebackWatering(waitMs: number): boolean {
  return waitMs >= COMEBACK_WATERING_MIN_WAIT_MS;
}

/** Holds the two profile fields the face_of_the_garden badge looks at. */
export interface ProfileBadgeFields {
  nickname: string | null;
  avatar_url: string | null;
}

/**
 * Tells whether a profile has both a nickname that is not blank and a photo, which earns
 * face_of_the_garden.
 */
export function isProfileComplete(profile: ProfileBadgeFields | null): boolean {
  if (!profile) return false;
  return String(profile.nickname ?? "").trim() !== "" && profile.avatar_url != null;
}

/** Holds the humidity settings joined to a sensor row. */
export interface JoinedHumidityConfig {
  calibrated_at?: string | null;
  minHumidityThreshold?: number;
  sleepDurationSeconds?: number;
}

/**
 * Gets the humidity settings joined to a sensor row. Supabase returns the join as one object or
 * as a list of one, depending on how it reads the relation, so this accepts both.
 */
export function getJoinedHumidityConfig<Config extends JoinedHumidityConfig>(
  joined: Config | Config[] | null | undefined,
): Config | null {
  if (!joined) return null;
  return Array.isArray(joined) ? joined[0] ?? null : joined;
}
