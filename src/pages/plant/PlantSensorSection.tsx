import { Button, Group, Text } from "@mantine/core";
import { IconCpu } from "@tabler/icons-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { PlantOverview } from "@/types";
import { SENSORS_PATH } from "@/constants/routes";
import { formatDuration, formatTimeAgo } from "@/utils/time";
import type { Translate } from "@/i18n/translate";

interface PlantSensorSectionProps {
  plant: PlantOverview;
  onCalibrateSensor: (deviceId: number) => void;
}

/** Says how full the battery of the sensor is, how often it reads the soil, and when it last did. */
function getSensorDescription(plant: PlantOverview, t: Translate): string {
  const lastReadingTime = formatTimeAgo(plant.lastMeasuredAt, t);
  const sentences = [
    plant.batteryPercent != null ? t("plantPage.batteryLine", { battery: plant.batteryPercent }) : null,
    plant.sleepDurationSeconds != null
      ? t("plantPage.intervalLine", { interval: formatDuration(plant.sleepDurationSeconds * 1000, t) })
      : null,
    lastReadingTime ? t("plantPage.lastReading", { time: lastReadingTime }) : t("plantPage.noReadingYet"),
  ];
  return sentences.filter(Boolean).join(" ");
}

/** Shows the sensor in the soil of the plant and lets the person calibrate or edit it, or set one up when there is none. */
export default function PlantSensorSection({ plant, onCalibrateSensor }: PlantSensorSectionProps) {
  const { t } = useTranslation();
  const { deviceId } = plant;

  return (
    <section className="plant-page__card" aria-labelledby="plant-sensor-title">
      <h2 id="plant-sensor-title" className="section-title plant-page__card-title">{t("plantPage.sensorTitle")}</h2>
      {deviceId == null ? (
        <>
          <Text fw={600}>{t("plantPage.noSensorTitle")}</Text>
          <Text mt={4}>{t("plantPage.noSensorBody")}</Text>
          <Button component={Link} to={`${SENSORS_PATH}?register=1&plantId=${plant.id}`} variant="default" mt="md">
            {t("plantPage.setUpSensor")}
          </Button>
        </>
      ) : (
        <>
          <p className="plant-page__serial">
            <IconCpu size={16} aria-hidden />
            {plant.serialNumber}
          </p>
          <Text mt={6}>{getSensorDescription(plant, t)}</Text>
          <Group gap="sm" mt="md">
            <Button
              variant="default"
              aria-label={t("plantPage.calibrateAria", { name: plant.name })}
              onClick={() => onCalibrateSensor(deviceId)}
            >
              {t("sensorNote.calibrate")}
            </Button>
            <Button component={Link} to={`${SENSORS_PATH}?deviceId=${deviceId}`} variant="default">
              {t("plantDetail.editDevice")}
            </Button>
          </Group>
        </>
      )}
    </section>
  );
}
