import supabase from "@/supabase";
import { recordClientEventAndToastUnlocks } from "@/services/achievementService";
import { readSignedInUser } from "@/utils/readSignedInUser";

/** Holds the notification choices Settings saves as soon as they change. The Telegram chat is saved on its own. */
export interface NotificationPreferences {
  notificationHour: number;
  notificationTimezone: string;
  inAppEnabled: boolean;
  emailEnabled: boolean;
  expeditionEnabled: boolean;
}

/** Holds the account's settings: its notification choices, Telegram chat, language and weather place. */
export interface NotificationSettings extends NotificationPreferences {
  id: number;
  telegramChatId: string;
  locale: string;
  weatherLat: number | null;
  weatherLng: number | null;
}

/** Holds the settings row as the database stores it. */
interface RawNotificationSettings {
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

/** Builds the account's settings from their database row. */
function buildNotificationSettings(row: RawNotificationSettings): NotificationSettings {
  return {
    id: row.id,
    telegramChatId: row.telegram_chat_id,
    notificationHour: row.notification_hour,
    notificationTimezone: row.notification_timezone,
    inAppEnabled: row.browser_notifications_enabled,
    emailEnabled: row.email_notifications_enabled,
    expeditionEnabled: row.expedition_notifications_enabled,
    locale: row.locale,
    weatherLat: row.weather_lat ?? null,
    weatherLng: row.weather_lng ?? null,
  };
}

/** Reads the signed-in account's settings, or null when it has none yet. */
export async function fetchSettings(): Promise<NotificationSettings | null> {
  const user = await readSignedInUser();

  const { data, error } = await supabase
    .from("notification_settings")
    .select(
      "id, telegram_chat_id, notification_hour, notification_timezone, browser_notifications_enabled, email_notifications_enabled, expedition_notifications_enabled, locale, weather_lat, weather_lng",
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw error;
  return data ? buildNotificationSettings(data as RawNotificationSettings) : null;
}

/**
 * Saves the notification choices. It leaves the Telegram chat alone, so a chat that Telegram
 * linked while Settings was open is never overwritten.
 */
export async function saveNotificationPreferences(preferences: NotificationPreferences): Promise<void> {
  const user = await readSignedInUser();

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
  await recordClientEventAndToastUnlocks("notification_settings_saved");
}

/** Saves the language the account's alerts and emails are written in. */
export async function updateLocale(locale: string): Promise<void> {
  const user = await readSignedInUser();

  const { error } = await supabase
    .from("notification_settings")
    .update({ locale, updatedAt: new Date().toISOString() })
    .eq("user_id", user.id);

  if (error) throw error;
}

/** Saves the place whose weather the outdoor watering alerts check. */
export async function updateWeatherLocation(lat: number, lng: number): Promise<void> {
  const user = await readSignedInUser();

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
