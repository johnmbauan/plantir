import { useEffect, useState } from "react";
import { Progress, Text, Stack } from "@mantine/core";
import { useTranslation } from "react-i18next";

const CYCLE_MS = 10000; // must match CALIBRATION_INTERVAL_MS in CalibrationRunner.cpp
const TICK_MS = 50;

interface Props {
  resetKey?: number;
}

/** Counts down to the sensor's next reading; remounted through its key so it restarts at zero. */
function CountdownProgress() {
  const { t } = useTranslation();
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    const startMs = Date.now();
    const id = window.setInterval(() => {
      setElapsedMs((Date.now() - startMs) % CYCLE_MS);
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  const secondsLeft = Math.max(1, Math.ceil((CYCLE_MS - elapsedMs) / 1000));
  return (
    <Stack gap={6}>
      <Text size="sm" c="dimmed">{t("calibrationWizard.reading.nextReading", { count: secondsLeft })}</Text>
      <Progress value={(elapsedMs / CYCLE_MS) * 100} size={4} color="green.4" aria-hidden />
    </Stack>
  );
}

export default function ReadingCountdownBar({ resetKey = 0 }: Props) {
  return <CountdownProgress key={resetKey} />;
}
