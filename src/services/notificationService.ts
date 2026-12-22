import supabase from "@/supabase";
import { PLANTS_PATH, GARDEN_PATH, buildPlantPagePath } from "@/constants/routes";
import { fetchPlantStatusesByIds } from "@/services/plantService";
import type { PlantSnooze, PlantStatus } from "@/types";
import { evaluateAndToastUnlocks, recordClientEvent, showUnlockToasts } from "@/services/achievementService";
import { requireUser } from "@/utils/requireUser";
import { WATERING_REPORT_MAX_AGE_HOURS } from "@/utils/wateringReport";

export interface NotificationSettings {
  id: number;
  telegram_chat_id: string;
  notification_hour: number;
  notification_timezone: string;
  browser_notifications_enabled: boolean;
  email_notifications_enabled: boolean;
  expedition_notifications_enabled: boolean;
  locale: string;
  weather_lat?: number | null;
  weather_lng?: number | null;
}

export type NotificationType =
  | "watering"
  | "offline"
  | "achievement"
  | "onboardingCompleted"
  | "expedition_returned"
  | "bond_level"
  | "personal_expedition";

export const NOTIFICATIONS_CHANGED_EVENT = "plantir-notifications-changed";

export interface WateringPayload {
  plantId: number;
  plantName: string;
  humidity: number;
  imageUrl: string | null;
  rain_forecasted?: boolean;
}

export interface OfflinePlantPayload {
  plantId: number;
  plantName: string;
  lastSeenAt: string | null;
}

export interface OfflinePayload {
  plants: OfflinePlantPayload[];
  notificationTimezone?: string;
}

export interface AchievementPayload {
  achievementKey: string;
  garden_element: string;
}

export interface OnboardingPayload {
  kind: "complete";
}

export interface ExpeditionReturnedPayload {
  expeditionId: string;
  destinationId: string;
}

export interface BondLevelPayload {
  achievementKey: string;
  bondLevel: number;
}

export interface PersonalExpeditionPayload {
  achievementKey: string;
}

export type NotificationPayload =
  | WateringPayload
  | OfflinePayload
  | AchievementPayload
  | OnboardingPayload
  | ExpeditionReturnedPayload
  | BondLevelPayload
  | PersonalExpeditionPayload;

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  payload: NotificationPayload;
  created_at: string;
}

export function isWateringPayload(payload: NotificationPayload): payload is WateringPayload {
  return "plantId" in payload && !("plants" in payload);
}

export function isOfflinePayload(payload: NotificationPayload): payload is OfflinePayload {
  return "plants" in payload;
}

export function isAchievementPayload(payload: NotificationPayload): payload is AchievementPayload {
  return "achievementKey" in payload && "garden_element" in payload;
}

export function isOnboardingPayload(payload: NotificationPayload): payload is OnboardingPayload {
  return "kind" in payload && payload.kind === "complete";
}

function shouldResolveNotification(
  notification: AppNotification,
  statusByPlantId: Map<number, PlantStatus[]>,
): boolean {
  if (notification.type === "watering" && isWateringPayload(notification.payload)) {
    const statuses = statusByPlantId.get(notification.payload.plantId) ?? [];
    return !statuses.includes("WATERING_NEEDED");
  }

  if (notification.type === "offline" && isOfflinePayload(notification.payload)) {
    return notification.payload.plants.every((plant) => {
      const statuses = statusByPlantId.get(plant.plantId) ?? [];
      return !statuses.includes("OFFLINE");
    });
  }

  return false;
}

export interface TelegramChatInfo {
  type: "private" | "group" | "supergroup" | "channel";
  title?: string;
  firstName?: string;
  lastName?: string;
  username?: string;
}

export type TelegramLookupErrorCode = "invalid_chat_id" | "chat_not_found" | "bot_not_in_chat" | "telegram_error" | "unknown";

export async function lookupTelegramChat(chatId: string): Promise<TelegramChatInfo> {
  const { data, error } = await supabase.functions.invoke("telegram-chat-lookup", {
    body: { chatId },
  });

  if (error) {
    const code = (data as { error?: string } | null)?.error as TelegramLookupErrorCode | undefined;
    throw Object.assign(new Error(code ?? "unknown"), { code: code ?? "unknown" });
  }

  const payload = data as { error?: TelegramLookupErrorCode } & TelegramChatInfo;
  if (payload.error) {
    throw Object.assign(new Error(payload.error), { code: payload.error });
  }

  return payload as TelegramChatInfo;
}

export async function fetchSettings(): Promise<NotificationSettings | null> {
  const user = await requireUser();

  const { data, error } = await supabase
    .from("notification_settings")
    .select(
      "id, telegram_chat_id, notification_hour, notification_timezone, browser_notifications_enabled, email_notifications_enabled, expedition_notifications_enabled, locale, weather_lat, weather_lng",
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw error;
  return data;
}

/** The notification choices Settings saves as soon as they change. The Telegram chat is saved on its own. */
export interface NotificationPreferences {
  notificationHour: number;
  notificationTimezone: string;
  inAppEnabled: boolean;
  emailEnabled: boolean;
  expeditionEnabled: boolean;
}

/**
 * Records that the person saved notification settings, which can unlock a Garden creature, and
 * shows any creature it unlocked. A failure is only logged: the settings are already saved.
 */
export async function recordNotificationSettingsSaved(): Promise<void> {
  try {
    const newly = await recordClientEvent("notification_settings_saved");
    showUnlockToasts(newly);
  } catch (err) {
    console.error("Failed to record notification_settings_saved achievement event:", err);
  }
}

/**
 * Saves the notification choices. It leaves the Telegram chat alone, so a chat that Telegram
 * linked while Settings was open is never overwritten.
 */
export async function saveNotificationPreferences(preferences: NotificationPreferences): Promise<void> {
  const user = await requireUser();

  const { error } = await supabase
    .from("notification_settings")
    .upsert(
      {
        user_id: user.id,
        notification_hour: preferences.notificationHour,
        notification_timezone: preferences.notificationTimezone,
        browser_notifications_enabled: preferences.inAppEnabled,
        email_notifications_enabled: preferences.emailEnabled,
        expedition_notifications_enabled: preferences.expeditionEnabled,
        updatedAt: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

  if (error) throw error;
  await recordNotificationSettingsSaved();
}

/** Saves the Telegram chat that alerts go to; an empty chat id disconnects Telegram. */
export async function saveTelegramChatId(chatId: string): Promise<void> {
  const user = await requireUser();

  const { error } = await supabase
    .from("notification_settings")
    .upsert(
      { user_id: user.id, telegram_chat_id: chatId, updatedAt: new Date().toISOString() },
      { onConflict: "user_id" },
    );

  if (error) throw error;
  if (chatId) await recordNotificationSettingsSaved();
}

/** Links that open the Plantir bot with a one-time code for this account. */
export interface TelegramLink {
  /** Opens a private chat with the bot. */
  chatUrl: string;
  /** Lets the person pick a group and adds the bot to it. */
  groupUrl: string;
  /** When the code stops working, as an ISO time. */
  expiresAt: string;
}

/** Asks the server for a one-time code and the links that open the bot with it. */
export async function createTelegramLink(): Promise<TelegramLink> {
  const { data, error } = await supabase.functions.invoke("telegram-connect", { body: { action: "createLink" } });
  if (error) throw error;
  return data as TelegramLink;
}

/** Asks the bot to send a test message to the linked chat. */
export async function sendTelegramTestMessage(): Promise<void> {
  const { error } = await supabase.functions.invoke("telegram-connect", { body: { action: "sendTest" } });
  if (error) throw error;
}

export async function updateLocale(locale: string): Promise<void> {
  const user = await requireUser();

  const { error } = await supabase
    .from("notification_settings")
    .update({ locale, updatedAt: new Date().toISOString() })
    .eq("user_id", user.id);

  if (error) throw error;
}

export async function updateWeatherLocation(lat: number, lng: number): Promise<void> {
  const user = await requireUser();

  const { error } = await supabase
    .from("notification_settings")
    .update({
      weather_lat: lat,
      weather_lng: lng,
      updatedAt: new Date().toISOString(),
    })
    .eq("user_id", user.id);

  if (error) throw error;
}

const MS_PER_HOUR = 60 * 60 * 1000;

/** Saves why, since when and until when the watering reminder of a plant is paused. */
async function saveSnooze(plantId: number, reason: PlantSnooze["reason"], hours: number): Promise<PlantSnooze> {
  const user = await requireUser();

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
  const user = await requireUser();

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

export async function unsnoozeNotification(plantId: number): Promise<void> {
  const user = await requireUser();

  const { error } = await supabase
    .from("plant_notification_snooze")
    .delete()
    .eq("user_id", user.id)
    .eq("plant_id", plantId);

  if (error) throw error;
}

export async function fetchUnreadNotifications(): Promise<AppNotification[]> {
  const user = await requireUser();

  const { data, error } = await supabase
    .from("notifications")
    .select("id, type, title, body, payload, created_at")
    .eq("user_id", user.id)
    .is("read_at", null)
    .is("resolved_at", null)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? []) as AppNotification[];
}

function collectPlantIdsFromNotifications(notifications: AppNotification[]): number[] {
  const ids = new Set<number>();

  for (const notification of notifications) {
    if (notification.type === "watering" && isWateringPayload(notification.payload)) {
      ids.add(notification.payload.plantId);
    } else if (notification.type === "offline" && isOfflinePayload(notification.payload)) {
      for (const plant of notification.payload.plants) {
        ids.add(plant.plantId);
      }
    }
  }

  return [...ids];
}

export async function autoResolveNotifications(notifications: AppNotification[]): Promise<AppNotification[]> {
  if (notifications.length === 0) return [];

  const plantIds = collectPlantIdsFromNotifications(notifications);
  const statusByPlantId = plantIds.length > 0
    ? await fetchPlantStatusesByIds(plantIds)
    : new Map<number, PlantStatus[]>();
  const toResolve = notifications.filter((n) => shouldResolveNotification(n, statusByPlantId));

  if (toResolve.length > 0) {
    const now = new Date().toISOString();
    await Promise.all(
      toResolve.map((n) =>
        supabase
          .from("notifications")
          .update({ resolved_at: now })
          .eq("id", n.id),
      ),
    );
  }

  const resolvedIds = new Set(toResolve.map((n) => n.id));
  const remaining = notifications.filter((n) => !resolvedIds.has(n.id));

  if (toResolve.length > 0) {
    void evaluateAndToastUnlocks();
  }

  return remaining;
}

export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id);

  if (error) throw error;
}

export async function markAllNotificationsRead(): Promise<void> {
  const user = await requireUser();

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("read_at", null)
    .is("resolved_at", null);

  if (error) throw error;

  try {
    const newly = await recordClientEvent("inbox_cleared");
    showUnlockToasts(newly);
  } catch (err) {
    console.error("Failed to record inbox_cleared achievement event:", err);
  }
}

export function getNotificationHref(notification: AppNotification): string {
  if (
    notification.type === "achievement" ||
    notification.type === "expedition_returned" ||
    notification.type === "bond_level" ||
    notification.type === "personal_expedition"
  )
    return GARDEN_PATH;
  if (notification.type === "onboardingCompleted") return PLANTS_PATH;
  if (notification.type === "offline" && isOfflinePayload(notification.payload)) {
    // The page of a plant says what to do about its silent sensor; the Plants page lists all silent ones.
    const [onlyPlant, ...otherPlants] = notification.payload.plants;
    return onlyPlant && otherPlants.length === 0
      ? buildPlantPagePath(onlyPlant.plantId)
      : `${PLANTS_PATH}?filter=OFFLINE`;
  }
  if (isWateringPayload(notification.payload)) {
    return buildPlantPagePath(notification.payload.plantId);
  }
  return PLANTS_PATH;
}
