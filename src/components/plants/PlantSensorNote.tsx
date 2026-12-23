import { Button } from "@mantine/core";
import { IconTool } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { PlantOverview } from "@/types";
import { formatDuration } from "@/utils/time";
import type { Translate } from "@/i18n/translate";
import "./PlantSensorNote.css";

/** Names what is wrong with a plant's sensor: it stopped sending readings, its battery is low, or it was never calibrated. */
type SensorProblem = "silent" | "lowBattery" | "notCalibrated";

interface PlantSensorNoteProps {
  plant: PlantOverview;
  isSensorCalibrated: boolean;
  onCalibrate: (deviceId: number) => void;
  onShowRestartHelp: (plant: PlantOverview) => void;
}

/** Finds the most urgent problem with the sensor of a plant, or null when the plant has no sensor or it works. */
function findSensorProblem(plant: PlantOverview, isSensorCalibrated: boolean): SensorProblem | null {
  if (plant.deviceId == null) return null;
  if (plant.statuses.includes("OFFLINE")) return "silent";
  if (plant.statuses.includes("RECHARGE_NEEDED")) return "lowBattery";
  if (!isSensorCalibrated) return "notCalibrated";
  return null;
}

/** Says how long the sensor has been quiet, and the likely cause when its battery was low. */
function getSilentText(plant: PlantOverview, t: Translate): string {
  if (!plant.lastMeasuredAt) return t("sensorNote.neverRead");

  const duration = formatDuration(Date.now() - new Date(plant.lastMeasuredAt).getTime(), t);
  return plant.statuses.includes("RECHARGE_NEEDED") && plant.batteryPercent != null
    ? t("sensorNote.silentLowBattery", { duration, battery: plant.batteryPercent })
    : t("sensorNote.silent", { duration });
}

/**
 * Says, next to a plant, what is wrong with its sensor and what to do about it.
 * It shows the most urgent problem only, and nothing when the sensor works.
 */
export default function PlantSensorNote({
  plant,
  isSensorCalibrated,
  onCalibrate,
  onShowRestartHelp,
}: PlantSensorNoteProps) {
  const { t } = useTranslation();
  const problem = findSensorProblem(plant, isSensorCalibrated);
  if (!problem) return null;

  const getLabelWithPlant = (label: string) => t("plantLeaderboard.forPlant", { action: label, name: plant.name });
  const text = {
    silent: () => getSilentText(plant, t),
    lowBattery: () => t("sensorNote.lowBattery", { battery: plant.batteryPercent }),
    notCalibrated: () => t("sensorNote.notCalibrated"),
  }[problem]();

  return (
    // A click anywhere else on the row opens the plant.
    <div className="plant-sensor-note" onClick={(event) => event.stopPropagation()}>
      <p className="plant-sensor-note__text">
        <IconTool size={16} className="plant-sensor-note__icon" aria-hidden />
        <span>{text}</span>
      </p>
      {problem === "silent" && (
        <Button
          className="plant-sensor-note__action"
          size="xs"
          variant="default"
          aria-label={getLabelWithPlant(t("sensorNote.showMeHow"))}
          onClick={() => onShowRestartHelp(plant)}
        >
          {t("sensorNote.showMeHow")}
        </Button>
      )}
      {problem === "notCalibrated" && (
        <Button
          className="plant-sensor-note__action"
          size="xs"
          variant="default"
          aria-label={getLabelWithPlant(t("sensorNote.calibrate"))}
          onClick={() => onCalibrate(plant.deviceId!)}
        >
          {t("sensorNote.calibrate")}
        </Button>
      )}
    </div>
  );
}
