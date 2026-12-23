// Manages the `user_garden_progress` row and client-attested events.
// All writes to that table go through this module.

import type { SupabaseClient } from "@supabase/supabase-js";
import { isClientEventKey } from "../_shared/domain/clientEvents.ts";
import { HttpError } from "../_shared/http.ts";
import type { GardenProgress } from "./achievementTypes.ts";

/** Holds how far either side of the alert hour a visit still counts as an alert-hour visit. */
const ALERT_HOUR_VISIT_WINDOW_HOURS = 2;

/**
 * Finds the `user_garden_progress` row for a user, creating it with defaults if it does not yet
 * exist. When two calls insert at once, the one that loses reads the row the other wrote.
 */
export async function findOrCreateGardenProgress(
  admin: SupabaseClient,
  userId: string,
): Promise<GardenProgress> {
  const { data: existing, error: readError } = await admin
    .from("user_garden_progress")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (readError) throw readError;
  if (existing) return existing as GardenProgress;

  const { data: inserted, error: insertError } = await admin
    .from("user_garden_progress")
    .insert({ user_id: userId })
    .select("*")
    .single();

  if (insertError) {
    const { data: again, error: againError } = await admin
      .from("user_garden_progress")
      .select("*")
      .eq("user_id", userId)
      .single();
    if (againError) throw againError;
    return again as GardenProgress;
  }

  return inserted as GardenProgress;
}

/**
 * Merges a whitelisted client-attested event into `user_garden_progress.client_events`.
 * Rejects keys not in `ALLOWED_CLIENT_EVENTS`. The caller is responsible for
 * running badge evaluation after the update.
 */
export async function writeClientEvent(
  admin: SupabaseClient,
  userId: string,
  eventKey: string,
): Promise<GardenProgress> {
  if (!isClientEventKey(eventKey)) {
    throw new HttpError(400, `Event key not allowed: ${eventKey}`);
  }

  const progress = await findOrCreateGardenProgress(admin, userId);
  const nextEvents = { ...(progress.client_events ?? {}), [eventKey]: true };

  const { error } = await admin
    .from("user_garden_progress")
    .update({ client_events: nextEvents })
    .eq("user_id", userId);
  if (error) throw error;

  return { ...progress, client_events: nextEvents };
}

/**
 * Records the current UTC date as the user's last dashboard visit and, if the
 * visit falls within ±2 hours of their configured notification hour, also marks
 * the `alert_hour_visit` client event. The caller is responsible for running
 * badge evaluation after the update.
 */
export async function writeDashboardVisit(
  admin: SupabaseClient,
  userId: string,
): Promise<GardenProgress> {
  const progress = await findOrCreateGardenProgress(admin, userId);
  const todayUtc = new Date().toISOString().slice(0, 10);

  const { data: settings } = await admin
    .from("notification_settings")
    .select("notification_hour, notification_timezone")
    .eq("user_id", userId)
    .maybeSingle();

  let clientEvents = { ...(progress.client_events ?? {}) };
  if (
    settings &&
    isNearAlertHour(new Date(), Number(settings.notification_hour), settings.notification_timezone)
  ) {
    clientEvents = { ...clientEvents, alert_hour_visit: true };
  }

  const { error } = await admin
    .from("user_garden_progress")
    .update({
      last_dashboard_visit: todayUtc,
      client_events: clientEvents,
    })
    .eq("user_id", userId);
  if (error) throw error;

  return { ...progress, client_events: clientEvents };
}

/**
 * Tells whether a moment falls within two hours of the account's alert hour, in the account's
 * time zone. The window wraps around midnight, and an unknown time zone counts as not near.
 */
export function isNearAlertHour(
  moment: Date,
  alertHour: number,
  timeZone: string | null | undefined,
): boolean {
  const zone = String(timeZone || "UTC").trim() || "UTC";
  let localHour: number;
  try {
    localHour = Number(
      new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: zone }).format(moment),
    );
  } catch {
    return false;
  }
  // Some engines print midnight as 24 in the 24-hour clock.
  if (localHour === 24) localHour = 0;
  const hoursApart = Math.abs(localHour - alertHour);
  return Math.min(hoursApart, 24 - hoursApart) <= ALERT_HOUR_VISIT_WINDOW_HOURS;
}

/**
 * Gets the healthy streak after a day on which every monitored plant was healthy. A streak that
 * already counted today stays, one that counted yesterday grows by a day, and any other starts at 1.
 */
export function getNextHealthyStreak(
  progress: Pick<GardenProgress, "last_all_healthy_date" | "healthy_streak_days">,
  todayUtc: string,
  yesterdayUtc: string,
): number {
  if (progress.last_all_healthy_date === todayUtc) return progress.healthy_streak_days;
  if (progress.last_all_healthy_date === yesterdayUtc) return (progress.healthy_streak_days ?? 0) + 1;
  return 1;
}
