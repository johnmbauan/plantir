import type { AccountLocale } from "../_shared/locale.ts";

// Holds the texts of the alert messages in each account language, and builds the messages from them.

/** Holds the date format of each account language; English dates are day-first, as in the app. */
const DATE_LOCALE_BY_ACCOUNT_LOCALE: Record<AccountLocale, string> = { it: "it-IT", en: "en-GB" };

const STRINGS = {
  en: {
    wateringTelegram:
      "⚠️ Warning! Plant {{plantName}} needs water! Moisture reading: {{humidity}}%",
    wateringTitle: "{{plantName}} needs water",
    wateringBody: "Moisture reading: {{humidity}}%",
    rainTodayTomorrow: "Rain is expected today and tomorrow — watering may not be needed.",
    rainToday: "Rain is expected today — watering may not be needed.",
    rainTomorrow: "Rain is expected tomorrow — watering may not be needed.",
    offlineTelegramIntro:
      "🔴 Warning! The sensors for the following plants haven't sent data in too long (possible low battery or malfunction):",
    neverSeen: "never seen",
    lastReading: "last reading {{time}}",
    plantLine: "• {{plantName}} ({{lastSeen}})",
    offlineTitleSingle: "{{plantName}} is offline",
    offlineTitleMulti: "{{count}} sensors offline",
    offlineBodyIntro: "The following plants haven't sent data in too long:",
    wateringSubjectMulti: "{{count}} plants need water",
    emailGreeting: "Hi,",
    emailIntro: "Here's today's plant status:",
    emailWateringHeading: "These plants need water",
    emailOfflineHeading: "These sensors are offline",
    emailOpenDashboard: "Open dashboard",
    emailManagePrefs: "Manage email alerts in Settings",
    emailTagline: "Plantir — home plant caring",
  },
  it: {
    wateringTelegram:
      "⚠️ Attenzione! La pianta {{plantName}} ha bisogno di acqua! Umidità rilevata: {{humidity}}%",
    wateringTitle: "{{plantName}} ha bisogno di acqua",
    wateringBody: "Umidità rilevata: {{humidity}}%",
    rainTodayTomorrow:
      "È prevista pioggia oggi e domani: l'annaffiatura potrebbe non essere necessaria.",
    rainToday: "È prevista pioggia oggi: l'annaffiatura potrebbe non essere necessaria.",
    rainTomorrow: "È prevista pioggia domani: l'annaffiatura potrebbe non essere necessaria.",
    offlineTelegramIntro:
      "🔴 Attenzione! I sensori delle seguenti piante non inviano dati da troppo tempo (possibile batteria scarica o malfunzionamento):",
    neverSeen: "mai rilevato",
    lastReading: "ultima lettura {{time}}",
    plantLine: "• {{plantName}} ({{lastSeen}})",
    offlineTitleSingle: "{{plantName}} è offline",
    offlineTitleMulti: "{{count}} sensori offline",
    offlineBodyIntro: "Le seguenti piante non inviano dati da troppo tempo:",
    wateringSubjectMulti: "{{count}} piante hanno bisogno di acqua",
    emailGreeting: "Ciao,",
    emailIntro: "Ecco lo stato delle tue piante oggi:",
    emailWateringHeading: "Queste piante hanno bisogno di acqua",
    emailOfflineHeading: "Questi sensori sono offline",
    emailOpenDashboard: "Apri la dashboard",
    emailManagePrefs: "Gestisci gli avvisi email nelle Impostazioni",
    emailTagline: "Plantir: cura delle piante di casa",
  },
} as const;

/** Names one alert text. */
type AlertKey = keyof typeof STRINGS.en;

/** Fills each {{name}} in a template with its value, and with nothing when the value is missing. */
function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => String(vars[key] ?? ""));
}

/** Gets one alert text in the account language, with its values filled in. */
export function getAlertText(
  locale: AccountLocale,
  key: AlertKey,
  vars: Record<string, string | number> = {},
): string {
  return fillTemplate(STRINGS[locale][key], vars);
}

/** Formats when a sensor last sent a reading, in the account language and time zone. */
export function formatLastSeen(
  locale: AccountLocale,
  lastSeenAt: string | null,
  timeZone: string,
): string {
  if (!lastSeenAt) return getAlertText(locale, "neverSeen");
  const time = new Date(lastSeenAt).toLocaleString(DATE_LOCALE_BY_ACCOUNT_LOCALE[locale], { timeZone });
  return getAlertText(locale, "lastReading", { time });
}

/** Builds the Telegram caption of a watering alert, with the rain note below it when there is one. */
export function buildWateringTelegramCaption(
  locale: AccountLocale,
  plantName: string,
  humidity: number,
  rainNote: string,
): string {
  const caption = getAlertText(locale, "wateringTelegram", { plantName, humidity });
  return rainNote ? `${caption}\n\n🌧️ ${rainNote}` : caption;
}

/** Builds the title and body of a watering alert in the app inbox. */
export function buildWateringInAppCopy(
  locale: AccountLocale,
  plantName: string,
  humidity: number,
  rainNote: string,
): { title: string; body: string } {
  const title = getAlertText(locale, "wateringTitle", { plantName });
  const humidityLine = getAlertText(locale, "wateringBody", { humidity });
  return {
    title,
    body: rainNote ? `${humidityLine}\n${rainNote}` : humidityLine,
  };
}

/** Builds the bullet line for one offline plant, with when its sensor was last seen. */
export function buildOfflinePlantLine(
  locale: AccountLocale,
  plantName: string,
  lastSeenAt: string | null,
  timeZone: string,
): string {
  return getAlertText(locale, "plantLine", {
    plantName,
    lastSeen: formatLastSeen(locale, lastSeenAt, timeZone),
  });
}

/** Builds the Telegram message that lists the offline plants. */
export function buildOfflineTelegramText(locale: AccountLocale, lines: string[]): string {
  return `${getAlertText(locale, "offlineTelegramIntro")}\n\n${lines.join("\n")}`;
}

/** Builds the title and body of the offline notice in the app inbox, naming the plant when there is one. */
export function buildOfflineInAppCopy(
  locale: AccountLocale,
  plantNames: string[],
  lines: string[],
): { title: string; body: string } {
  const title = plantNames.length === 1
    ? getAlertText(locale, "offlineTitleSingle", { plantName: plantNames[0] })
    : getAlertText(locale, "offlineTitleMulti", { count: plantNames.length });
  return {
    title,
    body: `${getAlertText(locale, "offlineBodyIntro")}\n\n${lines.join("\n")}`,
  };
}

/** Builds the subject of the daily email from the plants that need water and the sensors offline. */
export function buildEmailSubject(
  locale: AccountLocale,
  wateringNames: string[],
  offlineNames: string[],
): string {
  const watering = wateringNames.length === 0
    ? ""
    : wateringNames.length === 1
    ? getAlertText(locale, "wateringTitle", { plantName: wateringNames[0] })
    : getAlertText(locale, "wateringSubjectMulti", { count: wateringNames.length });
  const offline = offlineNames.length === 0
    ? ""
    : offlineNames.length === 1
    ? getAlertText(locale, "offlineTitleSingle", { plantName: offlineNames[0] })
    : getAlertText(locale, "offlineTitleMulti", { count: offlineNames.length });
  if (watering && offline) return `${watering} · ${offline}`;
  return watering || offline;
}
