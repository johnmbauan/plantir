import supabase from "@/supabase";
import type { PlantSnooze } from "@/types";
import { readSignedInUser } from "@/utils/readSignedInUser";
import { WATERING_REPORT_MAX_AGE_HOURS } from "@/utils/wateringReport";
import { MS_PER_HOUR } from "@/utils/time";

/** Saves why, since when and until when the watering reminder of a plant is paused. */
async function saveSnooze(plantId: number, reason: PlantSnooze["reason"], hours: number): Promise<PlantSnooze> {
  const user = await readSignedInUser();

  const now = Date.now();
  const snooze: PlantSnooze = {
    reason,
    snoozedAt: new Date(now).toISOString(),
    snoozedUntil: new Date(now + hours * MS_PER_HOUR).toISOString(),
  };

  const { error } = await supabase
    .from("plant_notification_snooze")
    .upsert(
      {
        user_id: user.id,
        plant_id: plantId,
        reason: snooze.reason,
        snoozed_at: snooze.snoozedAt,
        snoozed_until: snooze.snoozedUntil,
      },
      { onConflict: "user_id,plant_id" },
    );

  if (error) throw error;
  return snooze;
}

/** Pauses the watering reminder of a plant because the person wants it later. */
export async function snoozeNotification(plantId: number, hours: 24 | 48): Promise<PlantSnooze> {
  return saveSnooze(plantId, "later", hours);
}

/** Pauses the watering reminder of a plant because the person says it has been watered. */
export async function reportWatering(plantId: number, pauseHours: number): Promise<PlantSnooze> {
  return saveSnooze(plantId, "watered", pauseHours);
}

/**
 * Reads what the person did about their reminders in the last two days, by plant.
 * No pause lasts longer than that, so this holds all pauses that still run. It also holds waterings
 * whose pause has ended, because the dashboard compares those with later readings.
 */
export async function fetchRecentSnoozes(): Promise<Map<number, PlantSnooze>> {
  const user = await readSignedInUser();

  const { data, error } = await supabase
    .from("plant_notification_snooze")
    .select("plant_id, reason, snoozed_at, snoozed_until")
    .eq("user_id", user.id)
    .gt("snoozed_at", new Date(Date.now() - WATERING_REPORT_MAX_AGE_HOURS * MS_PER_HOUR).toISOString());

  if (error) throw error;

  return new Map(
    (data ?? []).map((row) => [
      row.plant_id as number,
      {
        reason: row.reason as PlantSnooze["reason"],
        snoozedAt: row.snoozed_at as string,
        snoozedUntil: row.snoozed_until as string,
      },
    ]),
  );
}

/** Ends the pause on a plant's watering reminder, so it can remind again. */
export async function unsnoozeNotification(plantId: number): Promise<void> {
  const user = await readSignedInUser();

  const { error } = await supabase
    .from("plant_notification_snooze")
    .delete()
    .eq("user_id", user.id)
    .eq("plant_id", plantId);

  if (error) throw error;
}
