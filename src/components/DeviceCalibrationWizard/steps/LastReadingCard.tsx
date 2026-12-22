import { Group, Loader, Text } from "@mantine/core";
import { IconArrowDown, IconArrowUp, IconDroplet, IconInfoCircle, type Icon } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useCurrentTime } from "@/hooks/useCurrentTime";
import {
  getReadingOffset,
  getTargetZonePercents,
  getWaterGaugePercent,
  type CalibrationTarget,
  type ReadingOffset,
} from "../calibrationValidation";
import type { ReceivedCalibrationReading } from "../hooks/useCalibrationWizard";
import ReadingCountdownBar from "./ReadingCountdownBar";
import "./ReadingStep.css";

/** The words and the arrow that tell the person how to move the sensor after a reading the step did not accept. */
interface PlacementHint {
  textKey: string;
  HintIcon: Icon;
}

const PLACEMENT_HINTS: Record<CalibrationTarget, Record<Exclude<ReadingOffset, "inRange">, PlacementHint>> = {
  dry: {
    tooWet: { textKey: "calibrationWizard.dry.tooWet", HintIcon: IconDroplet },
    tooDry: { textKey: "calibrationWizard.dry.tooDry", HintIcon: IconInfoCircle },
  },
  wet: {
    tooDry: { textKey: "calibrationWizard.wet.tooDry", HintIcon: IconArrowDown },
    tooWet: { textKey: "calibrationWizard.wet.tooWet", HintIcon: IconArrowUp },
  },
};

interface Props {
  target: CalibrationTarget;
  lastReading: ReceivedCalibrationReading | null;
  countdownKey: number;
}

/** Shows where the sensor's last reading landed between air and water, how to move the sensor, and when the next reading comes. */
export default function LastReadingCard({ target, lastReading, countdownKey }: Props) {
  const { t } = useTranslation();
  return (
    <section className="last-reading" data-testid="last-reading">
      {lastReading ? (
        <ReadingDetails target={target} lastReading={lastReading} />
      ) : (
        <Group gap="xs">
          <Loader size="xs" color="green" />
          <Text fw={700}>{t("calibrationWizard.reading.waiting")}</Text>
        </Group>
      )}
      <div className="last-reading__countdown">
        <ReadingCountdownBar resetKey={countdownKey} />
      </div>
    </section>
  );
}

interface ReadingDetailsProps {
  target: CalibrationTarget;
  lastReading: ReceivedCalibrationReading;
}

/** Shows how long ago the reading came, the hint for moving the sensor, and the gauge from air to water. */
function ReadingDetails({ target, lastReading }: ReadingDetailsProps) {
  const { t } = useTranslation();
  const now = useCurrentTime();
  const secondsAgo = Math.max(0, Math.floor((now - lastReading.receivedAt) / 1000));
  const offset = getReadingOffset(target, lastReading.rawValue);
  const hint = offset === "inRange" ? null : PLACEMENT_HINTS[target][offset];
  const readingPercent = Math.round(getWaterGaugePercent(lastReading.rawValue));
  const zone = getTargetZonePercents(target);

  return (
    <>
      <Text fw={700}>
        {secondsAgo === 0
          ? t("calibrationWizard.reading.justNow")
          : t("calibrationWizard.reading.secondsAgo", { count: secondsAgo })}
      </Text>
      <div role="status">
        {hint && (
          <p className="last-reading__hint">
            <hint.HintIcon size={20} aria-hidden className="last-reading__hint-icon" />
            {t(hint.textKey)}
          </p>
        )}
      </div>
      <div>
        <div
          className="reading-gauge"
          role="img"
          aria-label={t("calibrationWizard.reading.gaugeLabel", { percent: readingPercent })}
        >
          <div className="reading-gauge__track">
            <div className="reading-gauge__zone" style={{ left: `${zone.start}%`, right: `${100 - zone.end}%` }} />
          </div>
          <div className="reading-gauge__marker" data-testid="reading-gauge-marker" style={{ left: `${readingPercent}%` }} />
        </div>
        <div className="reading-gauge__ends">
          <span data-target={target === "dry"}>{t("calibrationWizard.reading.inAir")}</span>
          <span data-target={target === "wet"}>{t("calibrationWizard.reading.inWater")}</span>
        </div>
      </div>
    </>
  );
}
