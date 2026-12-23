// Sends the daily watering and offline alerts. Each run first works out which alerts to send
// without touching anything, then delivers them on Telegram and in the app inbox, and hands the
// email items to the digest.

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
import {
  buildRainNote,
  fetchRainForecastsByCoords,
  getCoordsKey,
  isRainForecast,
  type RainForecast,
} from "./weather.ts";
import { type AccountLocale, getAccountLocale } from "../_shared/locale.ts";
import { sendTelegramPhoto, sendTelegramText } from "../_shared/telegramBot.ts";
import { upsertInAppNotification } from "./notifications.ts";
import {
  buildOfflineInAppCopy,
  buildOfflinePlantLine,
  buildOfflineTelegramText,
  buildWateringInAppCopy,
  buildWateringTelegramCaption,
} from "./i18n.ts";

/** Holds a watering alert the run decided to send, with the humidity and rain note it shows. */
export interface WateringAlertToSend {
  row: WateringRow;
  locale: AccountLocale;
  humidity: number;
  /** Holds the rain note to add to the alert, or an empty text when no rain is expected. */
  rainNote: string;
}

/** Holds the offline alerts the run decided to send, grouped the way each channel sends them. */
export interface OfflineAlertsToSend {
  /** Holds the offline plants of each Telegram chat, which gets one message for all of them. */
  rowsByTelegramChat: Map<string, OfflineRow[]>;
  /** Holds the offline plants of each account with app alerts on, which gets one inbox notice. */
  rowsByInAppUser: Map<string, OfflineRow[]>;
  digestItems: OfflineDigestItem[];
}

/** Holds what happened to one plant's watering alert. */
export interface WateringAlertResult {
  plant: string;
  humidity: number;
  telegram: boolean;
  browser: boolean;
  rainNote: boolean;
}

/** Holds what the watering run sent, and the items it hands to the email digest. */
export interface WateringSendResult {
  alerts: WateringAlertResult[];
  digestItems: WateringDigestItem[];
}

/** Holds what happened to one plant's offline alert. */
export interface OfflineAlertResult {
  plant: string;
  telegram: boolean;
  browser: boolean;
}

/** Holds what the offline run sent, and the items it hands to the email digest. */
export interface OfflineSendResult {
  alerts: OfflineAlertResult[];
  digestItems: OfflineDigestItem[];
}

/** Gets the key that names one plant of one account in the snooze list. */
function getUserPlantKey(userId: string, plantId: number): string {
  return `${userId}:${Number(plantId)}`;
}

/** Reads the plants each account has snoozed right now, as keys from `getUserPlantKey`. */
async function readSnoozedUserPlantKeys(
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

  return new Set(rows.map((row) => getUserPlantKey(row.userId, row.plantId)));
}

/** Builds the email digest item of a watering alert, or null when the account gets no email. */
function buildWateringDigestItem(alert: WateringAlertToSend): WateringDigestItem | null {
  const { row } = alert;
  if (!row.emailEnabled || !row.email) return null;
  return {
    userId: row.userId,
    email: row.email,
    locale: row.locale,
    notificationTimezone: row.notificationTimezone,
    plantName: row.plantName,
    humidity: alert.humidity,
    rainNote: alert.rainNote,
  };
}

/** Builds the email digest item of an offline plant, or null when the account gets no email. */
function buildOfflineDigestItem(row: OfflineRow): OfflineDigestItem | null {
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

/** Finds the rain forecast for an outdoor plant's place, or null for an indoor plant. */
function findOutdoorForecast(
  row: WateringRow,
  forecastsByCoords: Map<string, RainForecast>,
): RainForecast | null {
  if (!row.isOutdoor || row.weatherLat == null || row.weatherLng == null) return null;
  return forecastsByCoords.get(getCoordsKey(Number(row.weatherLat), Number(row.weatherLng))) ?? null;
}

/**
 * Gets the watering alerts to send. It leaves out snoozed plants and plants that do not need water
 * by the dashboard's rule, and adds a rain note for outdoor plants where rain is expected.
 */
export function getWateringAlertsToSend(
  rows: WateringRow[],
  snoozedUserPlantKeys: Set<string>,
  forecastsByCoords: Map<string, RainForecast>,
): WateringAlertToSend[] {
  const alerts: WateringAlertToSend[] = [];
  for (const row of rows) {
    if (snoozedUserPlantKeys.has(getUserPlantKey(row.userId, row.plantId))) continue;

    const humidity = getEffectiveHumidity(Number(row.humidity), row.potDepthClass);
    if (!isWateringNeeded(humidity, Number(row.minHumidityThreshold))) continue;

    const locale = getAccountLocale(row.locale);
    const forecast = findOutdoorForecast(row, forecastsByCoords);
    const rainNote = forecast && isRainForecast(forecast) ? buildRainNote(forecast, locale) : "";
    alerts.push({ row, locale, humidity, rainNote });
  }
  return alerts;
}

/** Adds a row to the list kept under a key, starting the list when the key is new. */
function addToGroup<Row>(groups: Map<string, Row[]>, key: string, row: Row): void {
  const group = groups.get(key);
  if (group) group.push(row);
  else groups.set(key, [row]);
}

/** Gets the offline alerts to send, grouped by Telegram chat, by inbox account and for email. */
export function getOfflineAlertsToSend(rows: OfflineRow[]): OfflineAlertsToSend {
  const alerts: OfflineAlertsToSend = {
    rowsByTelegramChat: new Map(),
    rowsByInAppUser: new Map(),
    digestItems: [],
  };
  for (const row of rows) {
    if (row.chatId) addToGroup(alerts.rowsByTelegramChat, row.chatId, row);
    if (row.browserEnabled) addToGroup(alerts.rowsByInAppUser, row.userId, row);
    const digestItem = buildOfflineDigestItem(row);
    if (digestItem) alerts.digestItems.push(digestItem);
  }
  return alerts;
}

/**
 * Sends one watering alert on Telegram, with the plant's photo when it has one. It gives whether
 * Telegram accepted the message, and logs a failure instead of throwing it.
 */
async function sendWateringTelegramAlert(botToken: string, alert: WateringAlertToSend): Promise<boolean> {
  const { row } = alert;
  const caption = buildWateringTelegramCaption(alert.locale, row.plantName, alert.humidity, alert.rainNote);
  try {
    return row.imageUrl
      ? await sendTelegramPhoto(botToken, row.chatId, row.imageUrl, caption)
      : await sendTelegramText(botToken, row.chatId, caption);
  } catch (error) {
    console.error("Telegram watering alert failed:", error);
    return false;
  }
}

/** Adds or refreshes one watering alert in the app inbox, and gives whether it was stored. */
async function upsertWateringInAppAlert(connection: PoolClient, alert: WateringAlertToSend): Promise<boolean> {
  const { row } = alert;
  const { title, body } = buildWateringInAppCopy(alert.locale, row.plantName, alert.humidity, alert.rainNote);
  // These payload fields are stored with the notification, so their names must not change.
  const payload = {
    plantId: Number(row.plantId),
    plantName: row.plantName,
    humidity: alert.humidity,
    imageUrl: row.imageUrl,
    rain_forecasted: alert.rainNote !== "" || undefined,
  };
  const id = await upsertInAppNotification(connection, row.userId, "watering", title, body, payload);
  return id !== null;
}

/**
 * Sends the watering alerts for every plant that needs water now, on Telegram and in the app
 * inbox, and gives the email items to the digest.
 */
export async function sendWateringAlerts(
  connection: PoolClient,
  botToken: string,
): Promise<WateringSendResult> {
  const { rows } = await connection.queryObject<WateringRow>(WATERING_QUERY);
  if (rows.length === 0) return { alerts: [], digestItems: [] };

  const userIds = [...new Set(rows.map((row) => row.userId))];
  const [snoozedUserPlantKeys, forecastsByCoords] = await Promise.all([
    readSnoozedUserPlantKeys(connection, userIds),
    fetchRainForecastsByCoords(rows),
  ]);

  const results: WateringAlertResult[] = [];
  const digestItems: WateringDigestItem[] = [];
  for (const alert of getWateringAlertsToSend(rows, snoozedUserPlantKeys, forecastsByCoords)) {
    const telegram = alert.row.chatId ? await sendWateringTelegramAlert(botToken, alert) : false;
    const browser = alert.row.browserEnabled ? await upsertWateringInAppAlert(connection, alert) : false;
    const digestItem = buildWateringDigestItem(alert);
    if (digestItem) digestItems.push(digestItem);
    results.push({
      plant: alert.row.plantName,
      humidity: alert.humidity,
      telegram,
      browser,
      rainNote: alert.rainNote !== "",
    });
  }

  return { alerts: results, digestItems };
}

/** Builds the bullet lines of a group of offline plants, in the language of the group's account. */
function buildOfflineLines(locale: AccountLocale, rows: OfflineRow[]): string[] {
  return rows.map((row) => buildOfflinePlantLine(locale, row.plantName, row.lastSeenAt, row.notificationTimezone));
}

/**
 * Sends one Telegram message listing a chat's offline plants. It gives whether Telegram accepted
 * it, and logs a failure instead of throwing it, so one chat cannot stop the others.
 */
async function sendOfflineTelegramAlert(botToken: string, chatId: string, rows: OfflineRow[]): Promise<boolean> {
  const locale = getAccountLocale(rows[0].locale);
  try {
    return await sendTelegramText(botToken, chatId, buildOfflineTelegramText(locale, buildOfflineLines(locale, rows)));
  } catch (error) {
    console.error("Telegram offline alert failed:", error);
    return false;
  }
}

/** Adds or refreshes an account's offline notice in the app inbox, and gives whether it was stored. */
async function upsertOfflineInAppAlert(connection: PoolClient, userId: string, rows: OfflineRow[]): Promise<boolean> {
  const locale = getAccountLocale(rows[0].locale);
  const { title, body } = buildOfflineInAppCopy(
    locale,
    rows.map((row) => row.plantName),
    buildOfflineLines(locale, rows),
  );
  // These payload fields are stored with the notification, so their names must not change.
  const payload = {
    plants: rows.map((row) => ({
      plantId: Number(row.plantId),
      plantName: row.plantName,
      lastSeenAt: row.lastSeenAt,
    })),
    notificationTimezone: rows[0].notificationTimezone,
  };
  const id = await upsertInAppNotification(connection, userId, "offline", title, body, payload);
  return id !== null;
}

/**
 * Sends the offline alerts for every plant whose sensor has gone quiet: one Telegram message per
 * chat and one inbox notice per account. It gives the email items to the digest.
 */
export async function sendOfflineAlerts(
  connection: PoolClient,
  botToken: string,
): Promise<OfflineSendResult> {
  const { rows } = await connection.queryObject<OfflineRow>(OFFLINE_QUERY, [OFFLINE_SLEEP_MULTIPLIER]);
  if (rows.length === 0) return { alerts: [], digestItems: [] };

  const { rowsByTelegramChat, rowsByInAppUser, digestItems } = getOfflineAlertsToSend(rows);

  // Keyed by plant id, so two plants with the same name keep separate results.
  const resultsByPlantId = new Map<number, OfflineAlertResult>();
  const findResult = (row: OfflineRow): OfflineAlertResult => {
    const plantId = Number(row.plantId);
    let result = resultsByPlantId.get(plantId);
    if (!result) {
      result = { plant: row.plantName, telegram: false, browser: false };
      resultsByPlantId.set(plantId, result);
    }
    return result;
  };

  for (const [chatId, chatRows] of rowsByTelegramChat) {
    const telegram = await sendOfflineTelegramAlert(botToken, chatId, chatRows);
    for (const row of chatRows) findResult(row).telegram = telegram;
  }
  for (const [userId, userRows] of rowsByInAppUser) {
    const browser = await upsertOfflineInAppAlert(connection, userId, userRows);
    for (const row of userRows) findResult(row).browser = browser;
  }

  return { alerts: [...resultsByPlantId.values()], digestItems };
}
