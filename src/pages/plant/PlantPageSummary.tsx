import { Button } from "@mantine/core";
import { IconPencil } from "@tabler/icons-react";
import { Link } from "react-router-dom";
import { Trans, useTranslation } from "react-i18next";
import type { PlantOverview } from "@/types";
import type { CalibrationDueReason } from "@/utils/device";
import { getMoistureBarColor } from "@/constants/plantStatus";
import { buildPlantEditPath } from "@/constants/routes";
import { getSpeciesName } from "@/utils/plantDisplay";
import { capitalizeFirstLetter } from "@/utils/text";
import { formatTimeAgo } from "@/utils/time";
import type { WateringReport } from "@/utils/wateringReport";
import HumidityBar from "@/components/plants/HumidityBar";
import PlantSensorNote from "@/components/plants/PlantSensorNote";
import PlantWateringActions from "@/components/plants/PlantWateringActions";
import PlantStatusChips from "@/components/plants/PlantStatusChips";
import OutdoorPlantIcon from "@/components/plants/OutdoorPlantIcon";
import PlantPhoto from "@/pages/plant/PlantPhoto";
import type { Translate } from "@/i18n/translate";

interface PlantPageSummaryProps {
  plant: PlantOverview;
  wateringReport: WateringReport | null;
  /** Why the plant's sensor should be calibrated, or null when it needs no calibration. */
  calibrationDueReason: CalibrationDueReason | null;
  onMarkAsWatered: (plant: PlantOverview) => Promise<void>;
  onUndoWatering: (plantId: number) => Promise<void>;
  onCalibrateSensor: (deviceId: number) => void;
  onShowRestartHelp: (plant: PlantOverview) => void;
}

/** Names the species of the plant and says when it is kept outdoors, or returns null when there is nothing to say. */
function getPlantSubtitle(plant: PlantOverview, t: Translate): string | null {
  const species = getSpeciesName(plant);
  if (species && plant.isOutdoor) return t("plantPage.speciesOutdoors", { species: capitalizeFirstLetter(species) });
  if (species) return capitalizeFirstLetter(species);
  if (plant.isOutdoor) return t("plantPage.outdoors");
  return null;
}

/** Picks the sentence that compares the moisture of the plant with the line under which it needs water. */
function getMoistureSentenceKey({ humidityPercent, minHumidityThreshold }: PlantOverview): string {
  if (minHumidityThreshold == null) return "plantPage.moistureOnly";
  return humidityPercent! < minHumidityThreshold ? "plantPage.moistureUnderLine" : "plantPage.moistureAboveLine";
}

/** Says how moist the soil is and when the sensor last read it. It says nothing for a plant without a sensor. */
function PlantReading({ plant }: { plant: PlantOverview }) {
  const { t } = useTranslation();
  if (plant.deviceId == null) return null;
  if (plant.humidityPercent == null) return <p className="plant-page__reading">{t("plantPage.noReadingYet")}</p>;

  const time = formatTimeAgo(plant.lastMeasuredAt, t);
  return (
    <p className="plant-page__reading">
      <Trans
        i18nKey={getMoistureSentenceKey(plant)}
        values={{ moisture: plant.humidityPercent, threshold: plant.minHumidityThreshold }}
        components={{ strong: <strong /> }}
      />
      {time && ` ${t("plantPage.lastReading", { time })}`}
    </p>
  );
}

/**
 * Shows the top of the plant page: the photo, the name and species, the state of the plant,
 * and what to do about it now, such as reporting a watering or looking after its sensor.
 */
export default function PlantPageSummary({
  plant,
  wateringReport,
  calibrationDueReason,
  onMarkAsWatered,
  onUndoWatering,
  onCalibrateSensor,
  onShowRestartHelp,
}: PlantPageSummaryProps) {
  const { t } = useTranslation();
  const subtitle = getPlantSubtitle(plant, t);

  return (
    <div className="plant-page__summary">
      <PlantPhoto plant={plant} />
      <div className="plant-page__summary-body">
        <div className="plant-page__title-row">
          <div className="plant-page__title">
            <h1 className="plant-page__name">
              {plant.name}
              {plant.isOutdoor && (
                <OutdoorPlantIcon size={20} className="plant-page__outdoor" />
              )}
            </h1>
            {subtitle && <p className="plant-page__subtitle">{subtitle}</p>}
          </div>
          <Button
            component={Link}
            to={buildPlantEditPath(plant.id)}
            variant="default"
            leftSection={<IconPencil size={16} />}
            className="plant-page__edit"
          >
            {t("plantPage.edit")}
          </Button>
        </div>

        <div className="plant-page__status-row">
          <PlantStatusChips statuses={plant.statuses} expanded />
          <PlantReading plant={plant} />
        </div>

        {plant.deviceId != null && (
          <HumidityBar
            humidityPercent={plant.humidityPercent}
            threshold={plant.minHumidityThreshold}
            barColor={getMoistureBarColor(plant.statuses)}
            style={{ maxWidth: 560 }}
          />
        )}

        <PlantSensorNote
          plant={plant}
          calibrationDueReason={calibrationDueReason}
          onCalibrate={onCalibrateSensor}
          onShowRestartHelp={onShowRestartHelp}
        />
        <PlantWateringActions
          plant={plant}
          wateringReport={wateringReport}
          onMarkAsWatered={onMarkAsWatered}
          onUndo={onUndoWatering}
          isHintShown
        />
      </div>
    </div>
  );
}
