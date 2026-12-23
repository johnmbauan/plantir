import supabase from "@/supabase";
import { invokeEdgeFunction } from "@/services/edgeFunctionClient";
import { readSignedInUser } from "@/utils/readSignedInUser";
import type { AchievementKey } from "@/constants/achievements";
import type { DurationKey } from "@domain/gardenCatalog";

export type ExpeditionStatus = "active" | "ready" | "welcomed" | "cancelled";

export interface StoryCast {
  lead: AchievementKey;
  scout: AchievementKey | null;
  anchor: AchievementKey | null;
}

export interface FrozenOutcome {
  chapterKey: string;
  extraChapterKey: string | null;
  hookKey: string | null;
  cast: StoryCast;
  discoveryIds: string[];
  talentMatches: string[];
  observations: { achievementKey: AchievementKey; firstVisit: boolean }[];
  bondGrants: { achievementKey: AchievementKey; points: number }[];
}

/** Holds one expedition of the account: where it went, for how long, with whom, and how it went. */
export interface UserExpedition {
  id: string;
  destinationId: string;
  durationKey: DurationKey;
  team: AchievementKey[];
  startedAt: string;
  returnsAt: string;
  status: ExpeditionStatus;
  outcome: FrozenOutcome | null;
}

/** Holds how close the account is to one creature. */
export interface CreatureBond {
  achievementKey: AchievementKey;
  bondPoints: number;
  bondLevel: number;
  updatedAt: string;
}

/** Holds one gain of bond points: for which creature, from what, and why. */
export interface BondEvent {
  id: string;
  achievementKey: AchievementKey;
  source: "expedition" | "care" | "milestone";
  points: number;
  reasonCode: string;
  subjectId: string;
  createdAt: string;
}

/** Holds a keepsake the account found, and the expedition that found it. */
export interface UserDiscovery {
  discoveryId: string;
  expeditionId: string | null;
  unlockedAt: string;
}

/** Holds the account's sanctuary settings: the introduction, the decorations and the last celebrations. */
export interface SanctuaryRow {
  introCompleted: boolean;
  visibleDecorationIds: string[];
  lastCelebratedTier: number;
  lastWelcomedExpeditionId: string | null;
}

/** Holds everything the Garden shows about the sanctuary. */
export interface SanctuaryState {
  bonds: CreatureBond[];
  events: BondEvent[];
  expeditions: UserExpedition[];
  discoveries: UserDiscovery[];
  sanctuary: SanctuaryRow | null;
}

/** Names the actions the garden-expeditions function runs for the app. */
type ExpeditionAction = "bootstrap" | "depart" | "cancel" | "welcome" | "mark_intro";

/** Runs one garden-expeditions action and gives its answer. */
async function invokeExpedition<Answer = unknown>(
  action: ExpeditionAction,
  extra?: Record<string, unknown>,
): Promise<Answer> {
  return invokeEdgeFunction<Answer>("garden-expeditions", { action, ...extra });
}

/**
 * Sets up the account's sanctuary and grants the care points it has earned since the last time.
 */
export async function bootstrapSanctuary(): Promise<void> {
  await invokeExpedition("bootstrap");
}

/**
 * Grants the care points the account has earned, without waiting for or reporting a failure: the
 * points are a bonus, and the next visit grants them again.
 */
export async function grantCareBonds(): Promise<void> {
  try {
    await invokeExpedition("bootstrap");
  } catch (err) {
    console.error("Care bond grant failed:", err);
  }
}

/** Holds the expedition the server started, and whether it came back at once. */
export interface StartedExpedition {
  expeditionId: string;
  status: ExpeditionStatus;
  instant: boolean;
}

/** Sends a team to a destination for the chosen time. */
export async function departExpedition(
  destinationId: string,
  durationKey: DurationKey,
  team: AchievementKey[],
): Promise<StartedExpedition> {
  return invokeExpedition<StartedExpedition>("depart", { destinationId, durationKey, team });
}

/** Calls back an expedition that is still out. */
export async function cancelExpedition(expeditionId: string): Promise<void> {
  await invokeExpedition("cancel", { expeditionId });
}

/** Welcomes a returned team home and gives the outcome of its trip. */
export async function welcomeExpedition(expeditionId: string): Promise<FrozenOutcome> {
  return invokeExpedition<FrozenOutcome>("welcome", { expeditionId });
}

/** Records that the account finished the garden introduction. */
export async function markIntroCompleted(): Promise<void> {
  await invokeExpedition("mark_intro", { introCompleted: true });
}

// The rows below are the sanctuary tables as the database stores them; the functions after them
// build the app's types from them.

interface RawUserExpedition {
  id: string;
  destination_id: string;
  duration_key: DurationKey;
  team: AchievementKey[];
  started_at: string;
  returns_at: string;
  status: ExpeditionStatus;
  outcome: FrozenOutcome | null;
}

interface RawCreatureBond {
  achievement_key: AchievementKey;
  bond_points: number;
  bond_level: number;
  updated_at: string;
}

interface RawBondEvent {
  id: string;
  achievement_key: AchievementKey;
  source: BondEvent["source"];
  points: number;
  reason_code: string;
  subject_id: string;
  created_at: string;
}

interface RawUserDiscovery {
  discovery_id: string;
  expedition_id: string | null;
  unlocked_at: string;
}

interface RawSanctuaryRow {
  intro_completed: boolean;
  visible_decoration_ids: string[];
  last_celebrated_tier: number;
  last_welcomed_expedition_id: string | null;
}

/** Builds an expedition from its database row. */
function buildUserExpedition(row: RawUserExpedition): UserExpedition {
  return {
    id: row.id,
    destinationId: row.destination_id,
    durationKey: row.duration_key,
    team: row.team,
    startedAt: row.started_at,
    returnsAt: row.returns_at,
    status: row.status,
    outcome: row.outcome,
  };
}

/** Builds a creature bond from its database row. */
function buildCreatureBond(row: RawCreatureBond): CreatureBond {
  return {
    achievementKey: row.achievement_key,
    bondPoints: row.bond_points,
    bondLevel: row.bond_level,
    updatedAt: row.updated_at,
  };
}

/** Builds a bond event from its database row. */
function buildBondEvent(row: RawBondEvent): BondEvent {
  return {
    id: row.id,
    achievementKey: row.achievement_key,
    source: row.source,
    points: row.points,
    reasonCode: row.reason_code,
    subjectId: row.subject_id,
    createdAt: row.created_at,
  };
}

/** Builds a found keepsake from its database row. */
function buildUserDiscovery(row: RawUserDiscovery): UserDiscovery {
  return {
    discoveryId: row.discovery_id,
    expeditionId: row.expedition_id,
    unlockedAt: row.unlocked_at,
  };
}

/** Builds the sanctuary settings from their database row. */
function buildSanctuaryRow(row: RawSanctuaryRow): SanctuaryRow {
  return {
    introCompleted: row.intro_completed,
    visibleDecorationIds: row.visible_decoration_ids,
    lastCelebratedTier: row.last_celebrated_tier,
    lastWelcomedExpeditionId: row.last_welcomed_expedition_id,
  };
}

/** Reads the account's bonds, recent bond events, expeditions, keepsakes and sanctuary settings. */
export async function fetchSanctuaryState(): Promise<SanctuaryState> {
  const user = await readSignedInUser();

  const [bonds, events, expeditions, discoveries, sanctuary] = await Promise.all([
    supabase
      .from("user_creature_bonds")
      .select("achievement_key, bond_points, bond_level, updated_at")
      .eq("user_id", user.id),
    supabase
      .from("user_bond_events")
      .select("id, achievement_key, source, points, reason_code, subject_id, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(80),
    supabase
      .from("user_expeditions")
      .select("id, destination_id, duration_key, team, started_at, returns_at, status, outcome")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(40),
    supabase
      .from("user_discoveries")
      .select("discovery_id, expedition_id, unlocked_at")
      .eq("user_id", user.id),
    supabase
      .from("user_sanctuary")
      .select("intro_completed, visible_decoration_ids, last_celebrated_tier, last_welcomed_expedition_id")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  if (bonds.error) throw bonds.error;
  if (events.error) throw events.error;
  if (expeditions.error) throw expeditions.error;
  if (discoveries.error) throw discoveries.error;
  if (sanctuary.error) throw sanctuary.error;

  return {
    bonds: ((bonds.data ?? []) as RawCreatureBond[]).map(buildCreatureBond),
    events: ((events.data ?? []) as RawBondEvent[]).map(buildBondEvent),
    expeditions: ((expeditions.data ?? []) as RawUserExpedition[]).map(buildUserExpedition),
    discoveries: ((discoveries.data ?? []) as RawUserDiscovery[]).map(buildUserDiscovery),
    sanctuary: sanctuary.data ? buildSanctuaryRow(sanctuary.data as RawSanctuaryRow) : null,
  };
}
