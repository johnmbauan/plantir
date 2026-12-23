import supabase from "@/supabase";
import { fetchPlantStatusesByIds } from "@/services/plantService";
import type { PlantStatus } from "@/types";
import { evaluateAndToastUnlocks, recordClientEventAndToastUnlocks } from "@/services/achievementService";
import { readSignedInUser } from "@/utils/readSignedInUser";

/** Names each kind of notification the inbox holds. */
export type NotificationType =
  | "watering"
  | "offline"
  | "achievement"
  | "onboardingCompleted"
  | "expedition_returned"
  | "bond_level"
  | "personal_expedition";

/** Names the window event that tells listeners the inbox changed and should be read again. */
export const NOTIFICATIONS_CHANGED_EVENT = "plantir-notifications-changed";

// The payload interfaces below match the JSON stored with each notification. Old rows keep these
// field names, so they must not change.

/** Holds the stored details of a watering alert. */
export interface WateringPayload {
  plantId: number;
  plantName: string;
  humidity: number;
  imageUrl: string | null;
  rain_forecasted?: boolean;
}

/** Holds one plant of an offline alert. */
export interface OfflinePlantPayload {
  plantId: number;
  plantName: string;
  lastSeenAt: string | null;
}

/** Holds the stored details of an offline alert, which lists every quiet sensor. */
export interface OfflinePayload {
  plants: OfflinePlantPayload[];
  notificationTimezone?: string;
}

/** Holds the stored details of an unlocked badge. */
export interface AchievementPayload {
  achievementKey: string;
  garden_element: string;
}

/** Holds the stored details of a finished onboarding. */
export interface OnboardingPayload {
  kind: "complete";
}

/** Holds the stored details of an expedition that came back. */
export interface ExpeditionReturnedPayload {
  expeditionId: string;
  destinationId: string;
}

/** Holds the stored details of a creature that reached a new bond level. */
export interface BondLevelPayload {
  achievementKey: string;
  bondLevel: number;
}

/** Holds the stored details of a creature's personal expedition. */
export interface PersonalExpeditionPayload {
  achievementKey: string;
}

/** Holds the payload of any kind of notification. */
export type NotificationPayload =
  | WateringPayload
  | OfflinePayload
  | AchievementPayload
  | OnboardingPayload
  | ExpeditionReturnedPayload
  | BondLevelPayload
  | PersonalExpeditionPayload;

/** Holds the fields every notification has, with the payload of its kind. */
interface NotificationOfType<Type extends NotificationType, Payload extends NotificationPayload> {
  id: string;
  type: Type;
  title: string;
  body: string;
  payload: Payload;
  created_at: string;
}

/** Holds one inbox notification; checking its `type` tells the shape of its payload. */
export type AppNotification =
  | NotificationOfType<"watering", WateringPayload>
  | NotificationOfType<"offline", OfflinePayload>
  | NotificationOfType<"achievement", AchievementPayload>
  | NotificationOfType<"onboardingCompleted", OnboardingPayload>
  | NotificationOfType<"expedition_returned", ExpeditionReturnedPayload>
  | NotificationOfType<"bond_level", BondLevelPayload>
  | NotificationOfType<"personal_expedition", PersonalExpeditionPayload>;

// The stored payload is JSON written by the server, so these checks guard against old or broken
// rows even after the type has been checked.

/** Tells whether a stored payload has the shape of a watering alert. */
export function isWateringPayload(payload: NotificationPayload): payload is WateringPayload {
  return payload != null && "plantId" in payload && !("plants" in payload);
}

/** Tells whether a stored payload has the shape of an offline alert. */
export function isOfflinePayload(payload: NotificationPayload): payload is OfflinePayload {
  return payload != null && "plants" in payload && Array.isArray(payload.plants);
}

/** Tells whether a stored payload has the shape of an unlocked badge. */
export function isAchievementPayload(payload: NotificationPayload): payload is AchievementPayload {
  return payload != null && "achievementKey" in payload && "garden_element" in payload;
}

/** Tells whether an alert is settled: its plant no longer needs water, or its sensors are back. */
function isNotificationSettled(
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

/** Reads the signed-in account's notifications that are neither read nor resolved, newest first. */
export async function fetchUnreadNotifications(): Promise<AppNotification[]> {
  const user = await readSignedInUser();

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

/** Gets the ids of the plants that the watering and offline alerts are about. */
function getAlertPlantIds(notifications: AppNotification[]): number[] {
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

/**
 * Marks as resolved the alerts whose plants have recovered since, and gives the notifications that
 * remain. Resolving can unlock a badge, so it then checks for new ones.
 */
export async function resolveSettledNotifications(notifications: AppNotification[]): Promise<AppNotification[]> {
  if (notifications.length === 0) return [];

  const plantIds = getAlertPlantIds(notifications);
  const statusByPlantId = plantIds.length > 0
    ? await fetchPlantStatusesByIds(plantIds)
    : new Map<number, PlantStatus[]>();
  const settled = notifications.filter((notification) => isNotificationSettled(notification, statusByPlantId));
  if (settled.length === 0) return notifications;

  const now = new Date().toISOString();
  const results = await Promise.all(
    settled.map((notification) =>
      supabase.from("notifications").update({ resolved_at: now }).eq("id", notification.id),
    ),
  );
  const failed = results.find((result) => result.error);
  if (failed) throw failed.error;

  const settledIds = new Set(settled.map((notification) => notification.id));
  void evaluateAndToastUnlocks();
  return notifications.filter((notification) => !settledIds.has(notification.id));
}

/** Marks one notification as read. */
export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id);

  if (error) throw error;
}

/** Marks every open notification as read, which can unlock the inbox badge. */
export async function markAllNotificationsRead(): Promise<void> {
  const user = await readSignedInUser();

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("read_at", null)
    .is("resolved_at", null);

  if (error) throw error;
  await recordClientEventAndToastUnlocks("inbox_cleared");
}

/** Holds whether the live notification channel works, as the subscription reports it. */
export type NotificationChannelStatus = "connected" | "unavailable";

/**
 * Subscribes to the notifications the server broadcasts to this account as they are created. It
 * reports whether the live channel works, so the caller can poll instead, and gives a function that
 * ends the subscription.
 */
export function subscribeToNotifications(
  userId: string,
  accessToken: string,
  onNotification: (notification: AppNotification) => void,
  onStatus: (status: NotificationChannelStatus) => void,
): () => void {
  void supabase.realtime.setAuth(accessToken);

  const channel = supabase
    .channel(`user:${userId}`, { config: { private: true } })
    .on("broadcast", { event: "notification_created" }, (message) => {
      const notification = message.payload as AppNotification | undefined;
      if (notification?.id) onNotification(notification);
    })
    .subscribe((status) => {
      if (status === "SUBSCRIBED") onStatus("connected");
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") onStatus("unavailable");
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}
