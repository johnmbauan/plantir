import { useState } from "react";
import { Select, SimpleGrid, Stack, Switch } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { saveNotificationPreferences, type NotificationPreferences } from "@/services/userSettingsService";
import { markOnboardingStepComplete } from "@/services/onboardingService";
import SaveStatus from "./SaveStatus";
import SettingsSection from "./SettingsSection";
import { useSaveStatus } from "./useSaveStatus";

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, hour) => ({
  value: String(hour),
  label: `${String(hour).padStart(2, "0")}:00`,
}));

const TIMEZONE_OPTIONS = (Intl as unknown as { supportedValuesOf: (key: string) => string[] })
  .supportedValuesOf("timeZone")
  .map((timeZone) => ({ value: timeZone, label: timeZone }));

interface Props {
  /** The choices as they were saved when Settings opened. */
  initialPreferences: NotificationPreferences;
  /** The account's email, which the daily summary goes to. */
  accountEmail: string;
}

/** Shows the Notifications part of Settings and saves each choice as soon as it changes. */
export default function NotificationChoices({ initialPreferences, accountEmail }: Props) {
  const { t } = useTranslation();
  const [preferences, setPreferences] = useState(initialPreferences);
  const { saveState, runSave } = useSaveStatus();

  function updatePreferences(change: Partial<NotificationPreferences>) {
    const nextPreferences = { ...preferences, ...change };
    setPreferences(nextPreferences);
    void runSave(async () => {
      await saveNotificationPreferences(nextPreferences);
      void markOnboardingStepComplete("notifications").catch((err) => {
        console.error("Failed to record onboarding notifications step:", err);
      });
    });
  }

  return (
    <SettingsSection
      title={t("settings.notifications.title")}
      description={t("settings.notifications.description")}
      status={<SaveStatus saveState={saveState} />}
    >
      <Stack gap="lg">
        <Switch
          label={t("settings.notifications.inApp")}
          description={t("settings.notifications.inAppDescription")}
          checked={preferences.inAppEnabled}
          onChange={(event) => updatePreferences({ inAppEnabled: event.currentTarget.checked })}
        />
        <Switch
          label={t("settings.notifications.email")}
          description={
            accountEmail
              ? t("settings.notifications.emailDescription", { email: accountEmail })
              : t("settings.notifications.emailDescriptionMissing")
          }
          checked={preferences.emailEnabled}
          onChange={(event) => updatePreferences({ emailEnabled: event.currentTarget.checked })}
        />
        <Switch
          label={t("settings.notifications.expeditions")}
          description={t("settings.notifications.expeditionsDescription")}
          checked={preferences.expeditionEnabled}
          onChange={(event) => updatePreferences({ expeditionEnabled: event.currentTarget.checked })}
        />
      </Stack>
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md" className="settings-schedule">
        <Select
          label={t("settings.notifications.notificationTime")}
          data={HOUR_OPTIONS}
          value={String(preferences.notificationHour)}
          onChange={(hour) => updatePreferences({ notificationHour: Number(hour) })}
          allowDeselect={false}
        />
        <Select
          label={t("settings.notifications.timezone")}
          data={TIMEZONE_OPTIONS}
          value={preferences.notificationTimezone}
          onChange={(timeZone) => timeZone && updatePreferences({ notificationTimezone: timeZone })}
          searchable
          allowDeselect={false}
        />
      </SimpleGrid>
    </SettingsSection>
  );
}
