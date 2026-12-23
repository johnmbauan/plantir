import type { PlantOverview, PlantSnooze } from "@/types";
import type { Translate } from "@/i18n/translate";
import { MS_PER_HOUR, MS_PER_MINUTE } from "@/utils/time";

/** Says how long a snooze still runs, in whole hours or, under an hour, whole minutes: "23h left". */
export function getSnoozeTimeLeftLabel(snoozedUntil: string, t: Translate, nowMs = Date.now()): string {
  const timeLeftMs = new Date(snoozedUntil).getTime() - nowMs;
  if (timeLeftMs <= 0) return t("plantLeaderboard.expiring");
  const hours = Math.floor(timeLeftMs / MS_PER_HOUR);
  if (hours >= 1) return t("plantLeaderboard.hoursLeft", { hours });
  const minutes = Math.floor((timeLeftMs % MS_PER_HOUR) / MS_PER_MINUTE);
  return t("plantLeaderboard.minutesLeft", { minutes });
}

/** Tells whether the person asked to be reminded later, and that time has not come yet. */
export function isRemindedLater(snooze: PlantSnooze | undefined, nowMs = Date.now()): snooze is PlantSnooze {
  return snooze?.reason === "later" && new Date(snooze.snoozedUntil).getTime() > nowMs;
}

/**
 * Tells whether the latest reading is older than one reporting interval. A plant that is offline
 * or has never sent a reading counts as stale; a plant whose interval is unknown does not.
 */
export function isReadingStale(plant: PlantOverview, nowMs = Date.now()): boolean {
  if (plant.statuses.includes("OFFLINE")) return true;
  if (!plant.lastMeasuredAt) return true;
  if (plant.sleepDurationSeconds == null) return false;
  const ageMs = nowMs - new Date(plant.lastMeasuredAt).getTime();
  return ageMs > plant.sleepDurationSeconds * 1000;
}
