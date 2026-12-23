import type { PoolClient } from "postgres";
import type {
  OfflineDigestItem,
  OfflineRow,
  WateringDigestItem,
  WateringRow,
} from "./types.ts";
import { OFFLINE_QUERY, WATERING_QUERY } from "./queries.ts";
import {
  getEffectiveHumidity,
  isWateringNeeded,
  OFFLINE_SLEEP_MULTIPLIER,
} from "../_shared/domain/plantHealth.ts";
import { loadRainForecastsByCoords, rainNoteText } from "./weather.ts";
import { getAccountLocale } from "../_shared/locale.ts";
import { sendTelegramPhoto, sendTelegramText } from "../_shared/telegramBot.ts";
import { createInAppNotification } from "./notifications.ts";
import {
  offlineInAppCopy,
  offlinePlantLine,
  offlineTelegramText,
  wateringInAppCopy,
  wateringTelegramCaption,
} from "./i18n.ts";

async function loadSnoozedPlantIds(
  connection: PoolClient,
  userIds: string[],
): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();

  const { rows } = await connection.queryObject<{ userId: string; plantId: number }>(
    `SELECT user_id AS "userId", plant_id AS "plantId"
     FROM plant_notification_snooze
     WHERE user_id = ANY($1::uuid[])
       AND snoozed_until > now()`,
    [userIds],
  );

  return new Set(rows.map((r) => `${r.userId}:${Number(r.plantId)}`));
}

function digestFromWatering(
  row: WateringRow,
  humidity: number,
  rainNote: string,
): WateringDigestItem | null {
  if (!row.emailEnabled || !row.email) return null;
  return {
    userId: row.userId,
    email: row.email,
    locale: row.locale,
    notificationTimezone: row.notificationTimezone,
    plantName: row.plantName,
    humidity,
    rainNote,
  };
}

function digestFromOffline(row: OfflineRow): OfflineDigestItem | null {
  if (!row.emailEnabled || !row.email) return null;
  return {
    userId: row.userId,
    email: row.email,
    locale: row.locale,
    notificationTimezone: row.notificationTimezone,
    plantName: row.plantName,
    lastSeenAt: row.lastSeenAt,
  };
}

export interface WateringAlertResult {
  plant: string;
  humidity: number;
  telegram: boolean;
  browser: boolean;
  rainNote: boolean;
}

export interface WateringSendResult {
  alerts: WateringAlertResult[];
  digestItems: WateringDigestItem[];
}

export async function sendWateringAlerts(
  connection: PoolClient,
  botToken: string,
): Promise<WateringSendResult> {
  const { rows } = await connection.queryObject<WateringRow>(WATERING_QUERY);
  if (rows.length === 0) return { alerts: [], digestItems: [] };

  const userIds = [...new Set(rows.map((r) => r.userId))];
  const [snoozedKeys, rainByCoords] = await Promise.all([
    loadSnoozedPlantIds(connection, userIds),
    loadRainForecastsByCoords(rows),
  ]);

  const alerts: WateringAlertResult[] = [];
  const digestItems: WateringDigestItem[] = [];

  for (const row of rows) {
    const plantKey = `${row.userId}:${Number(row.plantId)}`;
    if (snoozedKeys.has(plantKey)) continue;

    const humidity = getEffectiveHumidity(Number(row.humidity), row.potDepthClass);
    if (!isWateringNeeded(humidity, Number(row.minHumidityThreshold))) continue;

    let rainForecasted = false;
    let rainNote = "";
    if (row.isOutdoor && row.weatherLat != null && row.weatherLng != null) {
      const forecast = rainByCoords.get(`${Number(row.weatherLat)},${Number(row.weatherLng)}`);
      if (forecast && (forecast.isRainForcastedForToday || forecast.isRainForcastedForTomorrow)) {
        rainForecasted = true;
        rainNote = rainNoteText(forecast, row.locale);
      }
    }

    const locale = getAccountLocale(row.locale);
    const caption = wateringTelegramCaption(locale, row.plantName, humidity, rainNote);

    let telegram = false;
    let browser = false;

    if (row.chatId) {
      try {
        telegram = row.imageUrl
          ? await sendTelegramPhoto(botToken, row.chatId, row.imageUrl, caption)
          : await sendTelegramText(botToken, row.chatId, caption);
      } catch (error) {
        console.error("Telegram watering alert failed:", error);
      }
    }

    if (row.browserEnabled) {
      const { title, body } = wateringInAppCopy(locale, row.plantName, humidity, rainNote);
      const payload = {
        plantId: Number(row.plantId),
        plantName: row.plantName,
        humidity,
        imageUrl: row.imageUrl,
        rain_forecasted: rainForecasted || undefined,
      };
      const id = await createInAppNotification(
        connection,
        row.userId,
        "watering",
        title,
        body,
        payload,
      );
      browser = id !== null;
    }

    const digest = digestFromWatering(row, humidity, rainNote);
    if (digest) digestItems.push(digest);

    alerts.push({ plant: row.plantName, humidity, telegram, browser, rainNote: rainForecasted });
  }

  return { alerts, digestItems };
}

export interface OfflineAlertResult {
  plant: string;
  telegram: boolean;
  browser: boolean;
}

export interface OfflineSendResult {
  alerts: OfflineAlertResult[];
  digestItems: OfflineDigestItem[];
}

export async function sendOfflineAlerts(
  connection: PoolClient,
  botToken: string,
): Promise<OfflineSendResult> {
  const { rows } = await connection.queryObject<OfflineRow>(OFFLINE_QUERY, [
    OFFLINE_SLEEP_MULTIPLIER,
  ]);
  if (rows.length === 0) return { alerts: [], digestItems: [] };

  const byTelegramChat = new Map<string, OfflineRow[]>();
  const byUserId = new Map<string, OfflineRow[]>();
  const digestItems: OfflineDigestItem[] = [];

  for (const row of rows) {
    if (row.chatId) {
      const list = byTelegramChat.get(row.chatId) ?? [];
      list.push(row);
      byTelegramChat.set(row.chatId, list);
    }
    if (row.browserEnabled) {
      const list = byUserId.get(row.userId) ?? [];
      list.push(row);
      byUserId.set(row.userId, list);
    }
    const digest = digestFromOffline(row);
    if (digest) digestItems.push(digest);
  }

  // Keyed by plant id, so two plants with the same name keep separate results.
  const notifiedByPlantId = new Map<number, OfflineAlertResult>();
  const findResult = (row: OfflineRow): OfflineAlertResult => {
    const plantId = Number(row.plantId);
    let result = notifiedByPlantId.get(plantId);
    if (!result) {
      result = { plant: row.plantName, telegram: false, browser: false };
      notifiedByPlantId.set(plantId, result);
    }
    return result;
  };

  for (const [chatId, plants] of byTelegramChat) {
    const locale = getAccountLocale(plants[0].locale);
    const lines = plants.map((r) =>
      offlinePlantLine(locale, r.plantName, r.lastSeenAt, r.notificationTimezone)
    );

    // One failed chat must not stop the other chats, the in-app notices or the email digest.
    let telegram = false;
    try {
      telegram = await sendTelegramText(botToken, chatId, offlineTelegramText(locale, lines));
    } catch (error) {
      console.error("Telegram offline alert failed:", error);
    }
    for (const r of plants) findResult(r).telegram = telegram;
  }

  for (const [userId, plants] of byUserId) {
    const locale = getAccountLocale(plants[0].locale);
    const lines = plants.map((r) =>
      offlinePlantLine(locale, r.plantName, r.lastSeenAt, r.notificationTimezone)
    );
    const { title, body } = offlineInAppCopy(
      locale,
      plants.map((r) => r.plantName),
      lines,
    );

    const payload = {
      plants: plants.map((r) => ({
        plantId: Number(r.plantId),
        plantName: r.plantName,
        lastSeenAt: r.lastSeenAt,
      })),
      notificationTimezone: plants[0].notificationTimezone,
    };

    const id = await createInAppNotification(
      connection,
      userId,
      "offline",
      title,
      body,
      payload,
    );

    for (const r of plants) findResult(r).browser = id !== null;
  }

  return { alerts: [...notifiedByPlantId.values()], digestItems };
}
