import type { SupabaseClient } from "@supabase/supabase-js";
import { HttpError } from "../_shared/http.ts";
import {
  EXPEDITION_DURATIONS,
  EXPEDITION_TEAM_SIZE,
  FIRST_OUTING_ID,
  getDestination,
  getExpeditionReturnTime,
  type DurationKey,
  type ExpeditionDestination,
} from "../_shared/domain/gardenCatalog.ts";
import { applyBondGrants, ensureBondsForUnlocks } from "./bonds.ts";
import { computeOutcome, type FrozenOutcome, type OutcomeHistory } from "./outcomes.ts";
import { persistReturnNotification, sendExternalReturnNotice } from "./notifications.ts";
import { grantCareBonds } from "./care.ts";

/** Reads the keys of every achievement the account has unlocked. */
async function readUnlockedAchievementKeys(admin: SupabaseClient, userId: string): Promise<string[]> {
  const { data, error } = await admin
    .from("user_achievements")
    .select("achievement_key")
    .eq("user_id", userId);
  if (error) throw error;
  return (data ?? []).map((row) => String(row.achievement_key));
}

async function ensureSanctuaryRow(admin: SupabaseClient, userId: string): Promise<void> {
  const { data } = await admin.from("user_sanctuary").select("user_id").eq("user_id", userId).maybeSingle();
  if (data) return;
  const { error } = await admin.from("user_sanctuary").insert({
    user_id: userId,
    intro_completed: false,
  });
  if (error && error.code !== "23505") throw error;
}

/**
 * Makes sure the account has a sanctuary row and a bond for every unlocked creature, then grants
 * the care points it has earned since the last visit.
 */
export async function bootstrapSanctuary(admin: SupabaseClient, userId: string): Promise<void> {
  await Promise.all([
    ensureBondsForUnlocks(admin, userId),
    ensureSanctuaryRow(admin, userId),
  ]);
  await grantCareBonds(admin, userId);
}

/**
 * Sends a team of unlocked creatures to a destination after checking the team, the route and that
 * no other expedition is out. An instant expedition comes back at once.
 */
export async function startExpedition(
  admin: SupabaseClient,
  userId: string,
  destinationId: string,
  durationKey: DurationKey,
  team: string[],
): Promise<{ expeditionId: string; status: string; instant: boolean }> {
  if (team.length !== EXPEDITION_TEAM_SIZE) throw new HttpError(400, "Team must have exactly three creatures");
  const unique = new Set(team);
  if (unique.size !== team.length) throw new HttpError(400, "Team members must be unique");

  const destination = getDestination(destinationId);
  if (!destination) throw new HttpError(400, "Unknown destination");
  if (!destination.durations.includes(durationKey)) throw new HttpError(400, "Duration is not available for this route");

  const unlocked = await readUnlockedAchievementKeys(admin, userId);
  if (unlocked.length < destination.minCreatures) throw new HttpError(400, "Destination is not available yet");
  if (team.some((key) => !unlocked.includes(key))) throw new HttpError(400, "Every team member must be unlocked");

  const { data: open } = await admin
    .from("user_expeditions")
    .select("id")
    .eq("user_id", userId)
    .in("status", ["active", "ready"])
    .maybeSingle();
  if (open) throw new HttpError(409, "An expedition is already in progress");

  const now = new Date();
  const returnsAt = getExpeditionReturnTime(now, EXPEDITION_DURATIONS[durationKey].hours);
  const instant = Boolean(destination.instant || durationKey === "instant");

  let outcome: FrozenOutcome | null = null;
  if (instant) {
    outcome = await freezeOutcome(admin, userId, destination, durationKey, team);
  }

  const { data, error } = await admin
    .from("user_expeditions")
    .insert({
      user_id: userId,
      destination_id: destinationId,
      duration_key: durationKey,
      team,
      started_at: now.toISOString(),
      returns_at: returnsAt.toISOString(),
      status: instant ? "ready" : "active",
      outcome,
    })
    .select("id")
    .single();
  if (error) throw error;

  if (instant) {
    await persistReturnNotification(admin, userId, data.id, destinationId);
  }

  return { expeditionId: data.id, status: instant ? "ready" : "active", instant };
}

/** Holds a past expedition row, as far as the next outcome depends on it. */
interface PastExpeditionRow {
  destination_id: string;
  team: string[] | null;
  outcome: unknown;
}

/**
 * Builds what the next outcome on a destination depends on from the account's past returns:
 * - the keepsakes already found,
 * - which creature has walked which trail,
 * - how many times the team has visited this destination,
 * - the chapters already read there.
 */
export function buildOutcomeHistory(
  destinationId: string,
  foundDiscoveryIds: string[],
  pastExpeditions: PastExpeditionRow[],
): OutcomeHistory {
  const visitedKeys = new Set<string>();
  const usedChapterKeys = new Set<string>();
  let visitIndex = 0;
  for (const row of pastExpeditions) {
    for (const member of row.team ?? []) {
      visitedKeys.add(`${row.destination_id}:${member}`);
    }
    if (row.destination_id !== destinationId) continue;
    visitIndex += 1;
    const past = row.outcome as FrozenOutcome | null;
    if (past?.chapterKey) usedChapterKeys.add(past.chapterKey);
    if (past?.extraChapterKey) usedChapterKeys.add(past.extraChapterKey);
  }
  return { alreadyFound: new Set(foundDiscoveryIds), visitedKeys, visitIndex, usedChapterKeys };
}

/**
 * Reads the account's past returns and works out the outcome of this expedition once, so it
 * reads the same every time the account opens it.
 */
async function freezeOutcome(
  admin: SupabaseClient,
  userId: string,
  destination: ExpeditionDestination,
  durationKey: DurationKey,
  team: string[],
): Promise<FrozenOutcome> {
  const [{ data: found }, { data: pastExpeditions }] = await Promise.all([
    admin.from("user_discoveries").select("discovery_id").eq("user_id", userId),
    admin
      .from("user_expeditions")
      .select("destination_id, team, status, outcome")
      .eq("user_id", userId)
      .in("status", ["ready", "welcomed"]),
  ]);
  const history = buildOutcomeHistory(
    destination.id,
    (found ?? []).map((row) => String(row.discovery_id)),
    pastExpeditions ?? [],
  );
  return computeOutcome(destination, durationKey, team, history);
}

/**
 * Brings back every expedition whose return time has passed: it freezes the outcome, adds the
 * return to the inbox and tells the account on its other channels. The cron job calls it.
 */
export async function completeDueExpeditions(admin: SupabaseClient): Promise<{ completed: number }> {
  const { data: due, error } = await admin
    .from("user_expeditions")
    .select("id, user_id, destination_id, duration_key, team")
    .eq("status", "active")
    .lte("returns_at", new Date().toISOString());
  if (error) throw error;

  let completed = 0;
  for (const row of due ?? []) {
    const destination = getDestination(String(row.destination_id));
    if (!destination) continue;

    const { data: claimed, error: claimError } = await admin
      .from("user_expeditions")
      .update({ status: "ready" })
      .eq("id", row.id)
      .eq("status", "active")
      .select("id")
      .maybeSingle();
    if (claimError) throw claimError;
    if (!claimed) continue;

    const outcome = await freezeOutcome(
      admin,
      String(row.user_id),
      destination,
      row.duration_key as DurationKey,
      row.team as string[],
    );

    const { error: outcomeError } = await admin
      .from("user_expeditions")
      .update({ outcome })
      .eq("id", row.id);
    if (outcomeError) throw outcomeError;

    await persistReturnNotification(admin, String(row.user_id), String(row.id), String(row.destination_id));
    await sendExternalReturnNotice(admin, String(row.user_id));
    await admin
      .from("user_expeditions")
      .update({ externally_notified_at: new Date().toISOString() })
      .eq("id", row.id);
    completed += 1;
  }

  return { completed };
}

/** Calls back the account's expedition that is still out, or fails when there is none. */
export async function cancelExpedition(admin: SupabaseClient, userId: string, expeditionId: string): Promise<void> {
  const { data, error } = await admin
    .from("user_expeditions")
    .update({ status: "cancelled", outcome: null })
    .eq("id", expeditionId)
    .eq("user_id", userId)
    .eq("status", "active")
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(404, "No active expedition to cancel");
}

/**
 * Welcomes a returned team home: it grants the outcome's bond points, keeps its keepsakes and marks
 * the expedition as welcomed.
 */
export async function welcomeExpedition(
  admin: SupabaseClient,
  userId: string,
  expeditionId: string,
): Promise<FrozenOutcome> {
  const { data: row, error } = await admin
    .from("user_expeditions")
    .select("id, destination_id, outcome, status")
    .eq("id", expeditionId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!row || row.status !== "ready" || !row.outcome) throw new HttpError(409, "Expedition is not ready to welcome");

  const outcome = row.outcome as FrozenOutcome;

  await applyBondGrants(
    admin,
    userId,
    outcome.bondGrants.map((grant) => ({
      achievementKey: grant.achievementKey,
      points: grant.points,
      source: "expedition",
      reasonCode: "expedition",
      subjectId: expeditionId,
    })),
    true,
  );

  if (outcome.discoveryIds.length > 0) {
    const { error: discoveryError } = await admin.from("user_discoveries").upsert(
      outcome.discoveryIds.map((discovery_id) => ({
        user_id: userId,
        discovery_id,
        expedition_id: expeditionId,
      })),
      { onConflict: "user_id,discovery_id", ignoreDuplicates: true },
    );
    if (discoveryError) throw discoveryError;
  }

  const { error: welcomeError } = await admin
    .from("user_expeditions")
    .update({ status: "welcomed" })
    .eq("id", expeditionId)
    .eq("user_id", userId)
    .eq("status", "ready");
  if (welcomeError) throw welcomeError;

  await admin.from("user_sanctuary").upsert({
    user_id: userId,
    last_welcomed_expedition_id: expeditionId,
    intro_completed: true,
    updated_at: new Date().toISOString(),
  });

  return outcome;
}

/** Records whether the account has finished the garden introduction. */
export async function setIntroCompleted(admin: SupabaseClient, userId: string, completed: boolean): Promise<void> {
  await admin.from("user_sanctuary").upsert({
    user_id: userId,
    intro_completed: completed,
    updated_at: new Date().toISOString(),
  });
}
