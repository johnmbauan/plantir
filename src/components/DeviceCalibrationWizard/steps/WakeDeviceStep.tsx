import { Stack, Text, Group, Loader } from "@mantine/core";
import { Trans, useTranslation } from "react-i18next";
import CalibrationExpiredPrompt from "./CalibrationExpiredPrompt";

interface Props {
  calibrationExpired: boolean;
  timedOut: boolean;
}

export default function WakeDeviceStep({ calibrationExpired, timedOut }: Props) {
  const { t } = useTranslation();
  return (
    <Stack gap="sm" mt="md">
      <Text className="card-title">{t("calibrationWizard.wake.title")}</Text>
      <Text>
        <Trans i18nKey="calibrationWizard.wake.instructions" components={{ bold: <strong /> }} />
      </Text>

      {calibrationExpired ? (
        <CalibrationExpiredPrompt />
      ) : timedOut ? (
        <Text c="var(--terracotta-800)" fw={500}>{t("calibrationWizard.wake.timeout")}</Text>
      ) : (
        <Group gap="xs" mt="xs">
          <Loader size="xs" color="green" />
          <Text c="dimmed">{t("calibrationWizard.wake.waiting")}</Text>
        </Group>
      )}
    </Stack>
  );
}
