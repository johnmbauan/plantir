import { useCallback, useState } from "react";
import { Anchor, Button, Collapse, Group, Loader, Stack, Text, UnstyledButton } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconBrandTelegram, IconCheck } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import TelegramSetupAccordion from "./TelegramSetupAccordion";
import { TelegramChatIdField } from "./TelegramChatIdField";
import { recordClientEventAndToastUnlocks } from "@/services/achievementService";
import { saveTelegramChatId, sendTelegramTestMessage } from "@/services/telegramService";
import { markOnboardingStepComplete } from "@/services/onboardingService";
import SettingsSection from "./SettingsSection";
import { useTelegramLinking } from "./useTelegramLinking";

/** What happened to the last test message: not sent yet, under way, arrived at Telegram, or refused. */
type TestMessageState = "idle" | "sending" | "sent" | "failed";

interface Props {
  /** The linked chat when Settings opened; empty when Telegram is not connected. */
  initialChatId: string;
}

/** Shows the Telegram part of Settings: one button to connect, and once connected a test message and a way to disconnect. */
export default function TelegramSettings({ initialChatId }: Props) {
  const { t } = useTranslation();
  const [chatId, setChatId] = useState(initialChatId);
  const [testMessageState, setTestMessageState] = useState<TestMessageState>("idle");
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [isManualEntryOpen, setIsManualEntryOpen] = useState(false);
  const [manualChatId, setManualChatId] = useState("");
  const [isSavingManualChat, setIsSavingManualChat] = useState(false);

  const handleLinked = useCallback((linkedChatId: string) => {
    setChatId(linkedChatId);
    notifications.show({ color: "green", title: t("settings.telegram.connected"), message: t("settings.telegram.connectedHint") });
    void recordClientEventAndToastUnlocks("notification_settings_saved");
    void markOnboardingStepComplete("notifications").catch((err) => {
      console.error("Failed to record onboarding notifications step:", err);
    });
  }, [t]);
  const linking = useTelegramLinking({ onLinked: handleLinked });

  async function handleSendTest() {
    setTestMessageState("sending");
    try {
      await sendTelegramTestMessage();
      setTestMessageState("sent");
    } catch (err) {
      console.error("Failed to send the Telegram test message:", err);
      setTestMessageState("failed");
    }
  }

  async function handleDisconnect() {
    setIsDisconnecting(true);
    try {
      await saveTelegramChatId("");
      setChatId("");
      setTestMessageState("idle");
    } catch (err) {
      console.error("Failed to disconnect Telegram:", err);
      notifications.show({ color: "red", title: t("common.error"), message: t("settings.saveStatus.failed") });
    } finally {
      setIsDisconnecting(false);
    }
  }

  async function handleSaveManualChat() {
    setIsSavingManualChat(true);
    try {
      const trimmedChatId = manualChatId.trim();
      await saveTelegramChatId(trimmedChatId);
      setChatId(trimmedChatId);
      setManualChatId("");
      setIsManualEntryOpen(false);
      void markOnboardingStepComplete("notifications").catch((err) => {
        console.error("Failed to record onboarding notifications step:", err);
      });
    } catch (err) {
      console.error("Failed to save the Telegram chat id:", err);
      notifications.show({ color: "red", title: t("common.error"), message: t("settings.saveStatus.failed") });
    } finally {
      setIsSavingManualChat(false);
    }
  }

  return (
    <SettingsSection title={t("settings.telegram.title")} description={t("settings.telegram.description")}>
      {chatId ? (
        <Stack gap="sm" align="flex-start">
          <Group gap={8} wrap="nowrap">
            <IconCheck size={20} color="var(--green-800)" aria-hidden />
            <Text fw={700} c="var(--green-800)">{t("settings.telegram.connected")}</Text>
          </Group>
          <Text c="dimmed">{t("settings.telegram.connectedHint")}</Text>
          <Group gap="sm">
            <Button variant="default" onClick={() => void handleSendTest()} loading={testMessageState === "sending"}>
              {t("settings.telegram.sendTest")}
            </Button>
            <Button variant="subtle" color="var(--terracotta-800)" onClick={() => void handleDisconnect()} loading={isDisconnecting}>
              {t("settings.telegram.disconnect")}
            </Button>
          </Group>
          <div role="status">
            {testMessageState === "sent" && <Text size="sm" c="var(--green-800)">{t("settings.telegram.testSent")}</Text>}
            {testMessageState === "failed" && <Text size="sm" c="var(--terracotta-800)">{t("settings.telegram.testFailed")}</Text>}
          </div>
        </Stack>
      ) : (
        <Stack gap="sm" align="flex-start">
          {linking.openedLink ? (
            <Stack gap="xs" align="flex-start" role="status">
              <Group gap="xs" wrap="nowrap">
                <Loader size="xs" color="blue" />
                <Text>{t("settings.telegram.waiting")}</Text>
              </Group>
              <Group gap="md">
                <Anchor href={linking.openedLink.url} target="_blank" rel="noopener noreferrer" className="settings-link-button">
                  {t("settings.telegram.openTelegram")}
                </Anchor>
                <Anchor component="button" type="button" c="dimmed" onClick={linking.cancelLinking} className="settings-link-button">
                  {t("common.cancel")}
                </Anchor>
              </Group>
            </Stack>
          ) : (
            <>
              <Button
                color="blue"
                leftSection={<IconBrandTelegram size={18} aria-hidden />}
                onClick={() => void linking.startLinking("chat")}
                loading={linking.isCreatingLink}
              >
                {t("settings.telegram.connect")}
              </Button>
              <Text maw="36rem">{t("settings.telegram.connectHint")}</Text>
              <div role="status">
                {linking.hasLinkExpired && <Text c="var(--terracotta-800)">{t("settings.telegram.expired")}</Text>}
                {linking.hasLinkFailed && <Text c="var(--terracotta-800)">{t("settings.telegram.linkFailed")}</Text>}
              </div>
              <Anchor component="button" type="button" onClick={() => void linking.startLinking("group")} className="settings-link-button">
                {t("settings.telegram.connectGroup")}
              </Anchor>
            </>
          )}

          <UnstyledButton
            className="settings-manual-toggle"
            aria-expanded={isManualEntryOpen}
            onClick={() => setIsManualEntryOpen((isOpen) => !isOpen)}
          >
            {t("settings.telegram.manualToggle")}
          </UnstyledButton>
          <Collapse in={isManualEntryOpen} className="settings-manual-entry">
            <Stack gap="sm">
              <TelegramSetupAccordion />
              <TelegramChatIdField value={manualChatId} onChange={setManualChatId} />
              <Button
                variant="default"
                onClick={() => void handleSaveManualChat()}
                loading={isSavingManualChat}
                disabled={!/^-?\d+$/.test(manualChatId.trim())}
                w="fit-content"
              >
                {t("settings.telegram.manualSave")}
              </Button>
            </Stack>
          </Collapse>
        </Stack>
      )}
    </SettingsSection>
  );
}
