import { Stack, Text, Group, Loader } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { CalibrationTarget } from "../calibrationValidation";
import type { ReceivedCalibrationReading } from "../hooks/useCalibrationWizard";
import { SensorInAirDrawing, SensorInWaterDrawing } from "./CalibrationDrawings";
import CalibrationExpiredPrompt from "./CalibrationExpiredPrompt";
import LastReadingCard from "./LastReadingCard";
import ListeningTimeLeft from "./ListeningTimeLeft";
import "./ReadingStep.css";

interface Props {
  /** Whether this step waits for the tip in open air or in water. */
  target: CalibrationTarget;
  lastReading: ReceivedCalibrationReading | null;
  listeningStartedAt: number | null;
  calibrationExpired: boolean;
  timedOut: boolean;
  countdownKey: number;
  saving: boolean;
}

/** Shows how to hold the sensor for the dry or the wet reading, and how the latest reading compares. */
export default function ReadingStep({
  target,
  lastReading,
  listeningStartedAt,
  calibrationExpired,
  timedOut,
  countdownKey,
  saving,
}: Props) {
  const { t } = useTranslation();
  return (
    <Stack gap="md" mt="md">
      {target === "wet" ? <SensorInWaterDrawing /> : <SensorInAirDrawing />}
      <Text>{t(`calibrationWizard.${target}.instructions`)}</Text>

      {calibrationExpired ? (
        <CalibrationExpiredPrompt />
      ) : timedOut ? (
        <Text c="var(--terracotta-800)" fw={500}>{t(`calibrationWizard.${target}.timeout`)}</Text>
      ) : saving ? (
        <Group gap="xs">
          <Loader size="xs" color="green" />
          <Text c="dimmed">{t("calibrationWizard.wet.saving")}</Text>
        </Group>
      ) : (
        <>
          <LastReadingCard target={target} lastReading={lastReading} countdownKey={countdownKey} />
          <ListeningTimeLeft listeningStartedAt={listeningStartedAt} />
        </>
      )}
    </Stack>
  );
}
