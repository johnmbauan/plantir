import { notifications } from "@mantine/notifications";
import supabase from "@/supabase";
import i18n from "@/i18n";
import type { AchievementKey, GardenElementId } from "@/constants/achievements";
import { GARDEN_PATH } from "@/constants/routes";
import { readSignedInUser } from "@/utils/readSignedInUser";
import { getAchievementCopy } from "@/utils/achievementDisplay";
import { grantCareBonds } from "@/services/expeditionService";
import { invokeEdgeFunction } from "@/services/edgeFunctionClient";
import type { ClientEventKey } from "@domain/clientEvents";

/** Holds one badge of the catalogue: its texts, the garden element it brings and its place in the list. */
export interface AchievementDefinition {
  key: AchievementKey;
  name: string;
  description: string;
  gardenElement: GardenElementId;
  sortOrder: number;
  isHidden: boolean;
}

export interface EarnedAchievement extends AchievementDefinition {
  unlockedAt: string;
}

export interface GardenState {
  earned: EarnedAchievement[];
  earnedCount: number;
}

type TFunc = (key: string, opts?: Record<string, unknown>) => string;
type GardenAction = "evaluate" | "record_client_event" | "dashboard_visit";

function mapDefinition(row: Record<string, unknown>): AchievementDefinition {
  return {
    key: row.key as AchievementKey,
    name: String(row.name),
    description: String(row.description),
    gardenElement: row.garden_element as GardenElementId,
    sortOrder: Number(row.sort_order),
    isHidden: Boolean(row.is_hidden),
  };
}

/** Runs one garden-achievements action and gives the definitions of the badges it unlocked. */
async function invokeGarden(
  action: GardenAction,
  extra?: { eventKey?: ClientEventKey },
): Promise<AchievementDefinition[]> {
  const data = await invokeEdgeFunction<unknown>("garden-achievements", { action, ...extra });
  if (!Array.isArray(data)) return [];
  return data.map((row) => mapDefinition(row as Record<string, unknown>));
}

/** Fetches every row from the `achievement_definitions` catalog table. */
export async function fetchAllDefinitions(): Promise<AchievementDefinition[]> {
  const { data, error } = await supabase
    .from("achievement_definitions")
    .select("key, name, description, garden_element, sort_order, is_hidden")
    .order("sort_order", { ascending: true });

  if (error) throw error;
  return (data ?? []).map((row) => mapDefinition(row as Record<string, unknown>));
}

/** Reads the badges the signed-in account has earned, in catalogue order. */
export async function fetchGardenState(): Promise<GardenState> {
  const user = await readSignedInUser();

  const { data, error } = await supabase
    .from("user_achievements")
    .select(
      `unlocked_at, achievement_definitions ( key, name, description, garden_element, sort_order, is_hidden )`,
    )
    .eq("user_id", user.id);

  if (error) throw error;

  const earned: EarnedAchievement[] = (data ?? [])
    .map((row) => {
      const def = row.achievement_definitions as unknown as Record<string, unknown> | null;
      if (!def) return null;
      return {
        ...mapDefinition(def),
        unlockedAt: String(row.unlocked_at),
      };
    })
    .filter((x): x is EarnedAchievement => x !== null)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return { earned, earnedCount: earned.length };
}

/** Asks the server to check every badge rule, and gives the badges that this unlocked. */
async function evaluateAchievements(): Promise<AchievementDefinition[]> {
  return invokeGarden("evaluate");
}

/** Reports an event the user did in the app, grants care bonds, and returns the badges it unlocked. */
async function recordClientEvent(eventKey: ClientEventKey): Promise<AchievementDefinition[]> {
  const newly = await invokeGarden("record_client_event", { eventKey });
  void grantCareBonds();
  return newly;
}

/** Reports a visit to the plant list, grants care bonds, and returns the badges it unlocked. */
async function recordDashboardVisit(): Promise<AchievementDefinition[]> {
  const newly = await invokeGarden("dashboard_visit");
  void grantCareBonds();
  return newly;
}

/**
 * Reports an event the user did in the app and shows a toast for any badge it unlocked. It never
 * throws: the event is a bonus to what the user did, so a failure is only logged.
 */
export async function recordClientEventAndToastUnlocks(eventKey: ClientEventKey): Promise<void> {
  try {
    showUnlockToasts(await recordClientEvent(eventKey));
  } catch (err) {
    console.error(`Failed to record the ${eventKey} achievement event:`, err);
  }
}

/**
 * Records a visit to the plant list and shows a toast for any badge it unlocked. It never throws,
 * for the same reason as recordClientEventAndToastUnlocks.
 */
export async function recordDashboardVisitAndToastUnlocks(): Promise<void> {
  try {
    showUnlockToasts(await recordDashboardVisit());
  } catch (err) {
    console.error("Failed to record the dashboard visit:", err);
  }
}

/**
 * Checks every badge rule, shows a toast for each badge this unlocked and grants care bonds. It
 * never throws, so callers can start it without waiting.
 */
export async function evaluateAndToastUnlocks(t: TFunc = i18n.t.bind(i18n)): Promise<AchievementDefinition[]> {
  try {
    const newly = await evaluateAchievements();
    showUnlockToasts(newly, t);
    void grantCareBonds();
    return newly;
  } catch (err) {
    console.error("Achievement evaluate failed:", err);
    return [];
  }
}

function openGarden(): void {
  if (window.location.pathname === GARDEN_PATH) return;
  window.location.assign(GARDEN_PATH);
}

export function showUnlockToasts(newAchievements: AchievementDefinition[], t: TFunc = i18n.t.bind(i18n)): void {
  if (newAchievements.length === 0) return;

  if (newAchievements.length === 1) {
    const a = newAchievements[0];
    const copy = getAchievementCopy(a.key, a);
    notifications.show({
      color: "green",
      title: copy.name,
      message: `${copy.description} ${t("garden.unlockToast.singleSuffix")}`,
      autoClose: 8000,
      onClick: openGarden,
    });
    return;
  }

  notifications.show({
    color: "green",
    title: t("garden.unlockToast.multiTitle"),
    message: t("garden.unlockToast.multiMessage", { count: newAchievements.length }),
    autoClose: 8000,
    onClick: openGarden,
  });
}
