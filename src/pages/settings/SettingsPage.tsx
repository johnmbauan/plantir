import { useEffect, useState } from "react";
import { SegmentedControl, Skeleton, Stack, Text, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { fetchSettings, type NotificationPreferences } from "@/services/notificationService";
import { markOnboardingStepComplete } from "@/services/onboardingService";
import { getErrorMessage } from "@/utils/error";
import NotificationChoices from "./NotificationChoices";
import ProfileSettings from "./ProfileSettings";
import SettingsSection from "./SettingsSection";
import TelegramSettings from "./TelegramSettings";
import "./SettingsPage.css";

const DEFAULT_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** The saved notification settings that the Notifications and Telegram parts start from. */
interface LoadedSettings {
  preferences: NotificationPreferences;
  telegramChatId: string;
}

/** The settings a new account starts with, used when it has none saved. */
const DEFAULT_SETTINGS: LoadedSettings = {
  preferences: {
    notificationHour: 6,
    notificationTimezone: DEFAULT_TIMEZONE,
    inAppEnabled: true,
    emailEnabled: false,
    expeditionEnabled: false,
  },
  telegramChatId: "",
};

/** Shows Settings: who you are, the language, notifications and Telegram, each saved as it changes. */
export default function SettingsPage() {
  const { t, i18n } = useTranslation();
  const { locale, setLocale } = useLanguage();
  const { session } = useAuth();
  const accountEmail = session?.user.email ?? "";
  const [loadedSettings, setLoadedSettings] = useState<LoadedSettings | null>(null);
  const [searchParams] = useSearchParams();
  const isReviewingFromChecklist = searchParams.get("review") === "notifications";

  useEffect(() => {
    if (!isReviewingFromChecklist) return;
    void markOnboardingStepComplete("notifications").catch((err) => {
      console.error("Failed to record onboarding notifications step:", err);
    });
  }, [isReviewingFromChecklist]);

  useEffect(() => {
    let isCancelled = false;
    fetchSettings()
      .then((settings) => {
        if (isCancelled) return;
        setLoadedSettings(settings ? {
          preferences: {
            notificationHour: settings.notification_hour,
            notificationTimezone: settings.notification_timezone,
            inAppEnabled: settings.browser_notifications_enabled,
            emailEnabled: settings.email_notifications_enabled,
            expeditionEnabled: Boolean(settings.expedition_notifications_enabled),
          },
          telegramChatId: settings.telegram_chat_id,
        } : DEFAULT_SETTINGS);
      })
      .catch((err) => {
        if (isCancelled) return;
        notifications.show({ color: "red", title: t("common.error"), message: getErrorMessage(err) });
        setLoadedSettings(DEFAULT_SETTINGS);
      });
    return () => {
      isCancelled = true;
    };
  }, [t]);

  async function handleLocaleChange(nextLocale: string) {
    try {
      await setLocale(nextLocale as "it" | "en");
      notifications.show({
        color: "green",
        title: i18n.t("settings.language.saved.title", { lng: nextLocale }),
        message: i18n.t("settings.language.saved.message", { lng: nextLocale }),
      });
    } catch (err) {
      notifications.show({ color: "red", title: t("common.error"), message: getErrorMessage(err) });
    }
  }

  return (
    <div className="settings-page">
      <Title order={1}>{t("settings.title")}</Title>
      <Text className="settings-page__intro">{t("settings.intro")}</Text>

      <Stack gap={0} mt="lg">
        <ProfileSettings />

        <SettingsSection title={t("settings.language.title")}>
          <SegmentedControl
            value={locale}
            onChange={(nextLocale) => void handleLocaleChange(nextLocale)}
            data={[
              { label: t("settings.language.it"), value: "it" },
              { label: t("settings.language.en"), value: "en" },
            ]}
            w="fit-content"
          />
        </SettingsSection>

        {loadedSettings ? (
          <>
            <NotificationChoices initialPreferences={loadedSettings.preferences} accountEmail={accountEmail} />
            <TelegramSettings initialChatId={loadedSettings.telegramChatId} />
          </>
        ) : (
          <SettingsSection title={t("settings.notifications.title")}>
            <Skeleton height={160} radius="md" data-testid="settings-loading" />
          </SettingsSection>
        )}
      </Stack>
    </div>
  );
}
