import i18n from "@/i18n";
import {
  isAchievementPayload,
  isOfflinePayload,
  isWateringPayload,
  type AppNotification,
} from "@/services/notificationService";
import { achievementCopy } from "@/utils/achievementDisplay";
import { relativeTime } from "@/utils/time";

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
    const copy = achievementCopy(notification.payload.achievementKey, {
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
    const payload = notification.payload as { achievementKey?: string; bondLevel?: number };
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
    const payload = notification.payload as { achievementKey?: string };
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

    const lastReading = relativeTime(plants[0].lastSeenAt, i18n.t);
    return lastReading
      ? i18n.t("notifications.alerts.lastReadingSummary", { time: lastReading })
      : i18n.t("notifications.alerts.neverSeenSummary");
  }

  return formatNotificationCopy(notification).body.split("\n")[0];
}
