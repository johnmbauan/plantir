import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useCurrentTime } from "@/hooks/useCurrentTime";

const LISTENING_DURATION_MS = 120000; // must match CALIBRATION_DURATION_MS in CalibrationRunner.cpp

interface Props {
  /** When the sensor's first calibration reading arrived, in milliseconds since 1970; null before it arrives. */
  listeningStartedAt: number | null;
}

/** Turns milliseconds into minutes and seconds, such as "1:12". */
function formatMinutesAndSeconds(milliseconds: number): string {
  const totalSeconds = Math.ceil(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** Says how much of the sensor's two minutes of calibration readings is left. */
export default function ListeningTimeLeft({ listeningStartedAt }: Props) {
  const { t } = useTranslation();
  const now = useCurrentTime();
  if (listeningStartedAt === null) return null;

  const millisecondsLeft = Math.max(0, LISTENING_DURATION_MS - (now - listeningStartedAt));
  return (
    <Text size="sm" c="dimmed">
      {t("calibrationWizard.reading.timeLeft", { time: formatMinutesAndSeconds(millisecondsLeft) })}
    </Text>
  );
}
