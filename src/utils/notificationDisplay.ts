import i18n from "@/i18n";
import { buildPlantPagePath, GARDEN_PATH, PLANTS_PATH } from "@/constants/routes";
import {
  isAchievementPayload,
  isOfflinePayload,
  isWateringPayload,
  type AppNotification,
  type NotificationType,
} from "@/services/notificationService";
import { getAchievementCopy } from "@/utils/achievementDisplay";
import { formatTimeAgo } from "@/utils/time";

/** Lists the notifications about the sanctuary's creatures, which change what the Garden shows. */
const SANCTUARY_NOTIFICATION_TYPES: readonly NotificationType[] = [
  "expedition_returned",
  "bond_level",
  "personal_expedition",
];

/** Lists the notifications that belong to the Garden: badges and the sanctuary's news. */
const GARDEN_NOTIFICATION_TYPES: readonly NotificationType[] = ["achievement", ...SANCTUARY_NOTIFICATION_TYPES];

/** Tells whether a notification is news from the sanctuary, so the Garden should load again. */
export function isSanctuaryNotificationType(type: NotificationType): boolean {
  return SANCTUARY_NOTIFICATION_TYPES.includes(type);
}

/** Tells whether a notification belongs to the Garden rather than to a plant. */
export function isGardenNotificationType(type: NotificationType): boolean {
  return GARDEN_NOTIFICATION_TYPES.includes(type);
}

/**
 * Gets the page a notification opens.
 * - Garden news opens the Garden.
 * - An offline alert about one plant opens that plant; about several, the Plants page showing the silent ones.
 * - A watering alert opens its plant.
 * - Anything else opens the Plants page.
 */
export function getNotificationHref(notification: AppNotification): string {
  if (isGardenNotificationType(notification.type)) return GARDEN_PATH;
  if (notification.type === "onboardingCompleted") return PLANTS_PATH;
  if (notification.type === "offline" && isOfflinePayload(notification.payload)) {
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

function dateLocale(language: string): string {
  return language.startsWith("it") ? "it-IT" : "en-US";
}

export function formatNotificationCopy(
  notification: AppNotification,
): { title: string; body: string } {
  const t = i18n.t.bind(i18n);
  const language = i18n.language;

  if (notification.type === "watering" && isWateringPayload(notification.payload)) {
    const { plantName, humidity, rain_forecasted } = notification.payload;
    const humidityLine = t("notifications.alerts.wateringBody", { humidity });
    return {
      title: t("notifications.alerts.wateringTitle", { plantName }),
      body: rain_forecasted
        ? `${humidityLine}\n${t("notifications.rainExpected")}`
        : humidityLine,
    };
  }

  if (notification.type === "offline" && isOfflinePayload(notification.payload)) {
    const { plants, notificationTimezone } = notification.payload;
    const lines = plants.map((plant) => {
      const lastSeen = plant.lastSeenAt
        ? t("notifications.alerts.lastReading", {
            time: new Date(plant.lastSeenAt).toLocaleString(
              dateLocale(language),
              notificationTimezone ? { timeZone: notificationTimezone } : undefined,
            ),
          })
        : t("notifications.alerts.neverSeen");
      return `• ${plant.plantName} (${lastSeen})`;
    });
    const title = plants.length === 1
      ? t("notifications.alerts.offlineTitleSingle", { plantName: plants[0].plantName })
      : t("notifications.alerts.offlineTitleMulti", { count: plants.length });
    return {
      title,
      body: `${t("notifications.alerts.offlineBodyIntro")}\n\n${lines.join("\n")}`,
    };
  }

  if (notification.type === "achievement" && isAchievementPayload(notification.payload)) {
    const copy = getAchievementCopy(notification.payload.achievementKey, {
      name: notification.title,
      description: notification.body,
    });
    return { title: copy.name, body: copy.description };
  }

  if (notification.type === "onboardingCompleted") {
    return {
      title: t("onboarding.complete.title"),
      body: t("onboarding.complete.message"),
    };
  }

  if (notification.type === "expedition_returned") {
    return {
      title: t("garden.notifications.returnedTitle"),
      body: t("garden.notifications.returnedBody"),
    };
  }

  if (notification.type === "bond_level") {
    const { payload } = notification;
    const name = payload.achievementKey
      ? t(`garden.creatures.${payload.achievementKey}.name`, { defaultValue: payload.achievementKey })
      : "";
    const level = payload.bondLevel ? t(`garden.bondLevels.${payload.bondLevel}`) : "";
    return {
      title: t("garden.notifications.bondTitle", { name, level }),
      body: t("garden.notifications.bondBody"),
    };
  }

  if (notification.type === "personal_expedition") {
    const { payload } = notification;
    const name = payload.achievementKey
      ? t(`garden.creatures.${payload.achievementKey}.name`, { defaultValue: payload.achievementKey })
      : "";
    return {
      title: t("garden.notifications.personalTitle"),
      body: t("garden.notifications.personalBody", { name }),
    };
  }

  return { title: notification.title, body: notification.body };
}

/**
 * Builds the short text shown under a notification's title, where the full body does not fit.
 * An offline notification names its plants. When there is only one, the title already names it, so
 * the text says when it last reported.
 */
export function formatNotificationSummary(notification: AppNotification): string {
  if (notification.type === "offline" && isOfflinePayload(notification.payload)) {
    const { plants } = notification.payload;
    if (plants.length !== 1) return plants.map((plant) => plant.plantName).join(", ");

    const lastReading = formatTimeAgo(plants[0].lastSeenAt, i18n.t);
    return lastReading
      ? i18n.t("notifications.alerts.lastReadingSummary", { time: lastReading })
      : i18n.t("notifications.alerts.neverSeenSummary");
  }

  return formatNotificationCopy(notification).body.split("\n")[0];
}
