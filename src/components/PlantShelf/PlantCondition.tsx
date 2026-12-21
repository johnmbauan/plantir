import { VisuallyHidden } from "@mantine/core";
import type { ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import type { EnrichedPlant } from "@/types";
import type { ShelvedPlant } from "@/utils/plantShelves";
import { formatDuration } from "@/utils/time";

/** A plant this many percentage points under its line, or fewer, is "just under" it. */
const JUST_UNDER_POINTS = 5;

/** A plant this many percentage points under its line, or more, is "well under" it. */
const WELL_UNDER_POINTS = 10;

const DAYS_IN_A_MONTH = 30;

type Translate = ReturnType<typeof useTranslation>["t"];

function getMillisecondsUntil(isoTime: string): number {
  return new Date(isoTime).getTime() - Date.now();
}

function getDistanceKey(moisture: number, threshold: number): string {
  const pointsUnder = threshold - moisture;
  if (pointsUnder <= JUST_UNDER_POINTS) return "dashboard.plant.justUnder";
  return pointsUnder < WELL_UNDER_POINTS ? "dashboard.plant.under" : "dashboard.plant.wellUnder";
}

function getDaysLeftText(daysLeft: number, t: Translate): string {
  if (daysLeft < 1) return t("dashboard.plant.lessThanADayLeft");
  if (daysLeft > DAYS_IN_A_MONTH) return t("dashboard.plant.moreThanAMonthLeft");
  return t("dashboard.plant.daysLeft", { count: daysLeft });
}

/** Says how long a sensor has been silent, and the likely reason when the battery was low. */
function getSilentText(plant: EnrichedPlant, t: Translate): string {
  if (!plant.lastMeasuredAt) return t("dashboard.plant.neverReported");

  const sentences = [
    t("dashboard.plant.silent", { duration: formatDuration(-getMillisecondsUntil(plant.lastMeasuredAt), t) }),
  ];
  if (plant.statuses.includes("RECHARGE_NEEDED")) {
    sentences.push(t("dashboard.plant.batteryWasLow", { percent: plant.batteryPercent }));
  }
  if (plant.statuses.includes("WATERING_NEEDED")) sentences.push(t("dashboard.plant.wasDry"));
  return sentences.join(" ");
}

function getWaitingText({ lastMeasuredAt, sleepDurationSeconds }: EnrichedPlant, t: Translate): string {
  const remainingMs = lastMeasuredAt
    ? getMillisecondsUntil(lastMeasuredAt) + (sleepDurationSeconds ?? 0) * 1000
    : 0;

  return remainingMs > 0
    ? t("dashboard.plant.waiting", { duration: formatDuration(remainingMs, t) })
    : t("dashboard.plant.waitingAnyMoment");
}

/** Says what the person should know about a thirsty plant, after its moisture. */
function getThirstyNote({ plant, wateringReport, remindedAgainAt }: ShelvedPlant, t: Translate): string | null {
  if (wateringReport === "waiting") return getWaitingText(plant, t);
  if (remindedAgainAt) {
    return t("dashboard.plant.paused", { duration: formatDuration(getMillisecondsUntil(remindedAgainAt), t) });
  }
  return wateringReport === "unnoticed" ? t("dashboard.plant.unnoticed") : null;
}

/** Shows in words how a plant is doing: its moisture, how long it lasts, and what happened to its sensor. */
export default function PlantCondition({ shelvedPlant, id }: { shelvedPlant: ShelvedPlant; id: string }) {
  const { t } = useTranslation();
  const { plant, daysLeft } = shelvedPlant;
  const { statuses, humidityPercent, threshold, batteryPercent } = plant;
  const lines: ReactNode[] = [];

  if (statuses.includes("NO_SENSOR")) {
    lines.push(t("dashboard.plant.noSensor"));
  } else if (statuses.includes("OFFLINE")) {
    lines.push(getSilentText(plant, t));
  } else {
    const isThirsty = statuses.includes("WATERING_NEEDED");
    lines.push(
      <>
        <VisuallyHidden>{t("dashboard.plant.moisture")} </VisuallyHidden>
        {isThirsty ? (
          <Trans
            i18nKey={getDistanceKey(humidityPercent ?? 0, threshold ?? 0)}
            values={{ moisture: humidityPercent, threshold }}
            components={{ bold: <strong /> }}
          />
        ) : (
          <strong>{humidityPercent}%</strong>
        )}
      </>,
      isThirsty ? getThirstyNote(shelvedPlant, t) : daysLeft != null && getDaysLeftText(daysLeft, t),
      statuses.includes("RECHARGE_NEEDED") && t("dashboard.plant.batteryIsLow", { percent: batteryPercent }),
    );
  }

  return (
    <div id={id} className="shelf-plant__condition">
      {lines.map((line, index) => line && <p key={index}>{line}</p>)}
    </div>
  );
}
