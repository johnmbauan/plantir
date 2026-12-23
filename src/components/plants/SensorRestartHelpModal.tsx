import { Button, Group, Modal, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { PlantOverview } from "@/types";
import "./SensorRestartHelpModal.css";

interface SensorRestartHelpModalProps {
  plant: PlantOverview | null;
  opened: boolean;
  onClose: () => void;
}

/** Explains, step by step, how to wake up the sensor of a plant that stopped sending readings. */
export default function SensorRestartHelpModal({ plant, opened, onClose }: SensorRestartHelpModalProps) {
  const { t } = useTranslation();
  const batteryWasLow = plant?.statuses.includes("RECHARGE_NEEDED") && plant.batteryPercent != null;
  const steps = [
    ...(batteryWasLow ? [t("sensorRestartHelp.chargeStep", { battery: plant?.batteryPercent })] : []),
    t("sensorRestartHelp.capStep"),
    t("sensorRestartHelp.restartStep"),
    t("sensorRestartHelp.closeStep"),
  ];

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t("sensorRestartHelp.title", { name: plant?.name ?? "" })}
      closeButtonProps={{ "aria-label": t("common.close") }}
    >
      <Stack gap="md">
        <ol className="sensor-restart-steps">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <Text size="sm" c="dimmed">
          {t("sensorRestartHelp.stillSilent")}
        </Text>
        <Group justify="flex-end">
          <Button onClick={onClose}>{t("common.done")}</Button>
        </Group>
      </Stack>
    </Modal>
  );
}
