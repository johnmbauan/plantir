import { useId } from "react";
import { Tooltip } from "@mantine/core";
import { IconSun } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { getPlantFoliageShape } from "@/constants/foliage";
import type { EnrichedPlant } from "@/types";
import type { ShelvedPlant } from "@/utils/plantShelves";
import type { RainDay } from "@/utils/rainForecast";
import PlantCareActions, { type PlantCareHandlers } from "./PlantCareActions";
import PlantCondition from "./PlantCondition";
import PotDrawing from "./PotDrawing";

interface ShelfPlantProps extends PlantCareHandlers {
  shelvedPlant: ShelvedPlant;
  /** The moisture of the plant before the last load, or null when it is new on the page. */
  previousMoisture: number | null;
  rainDay: RainDay | null;
  highlighted: boolean;
  onOpenPlant: (plant: EnrichedPlant) => void;
}

/** Shows one plant on a shelf: its pot, its name, how it is doing and what can be done. */
export default function ShelfPlant({
  shelvedPlant,
  previousMoisture,
  rainDay,
  highlighted,
  onOpenPlant,
  ...careHandlers
}: ShelfPlantProps) {
  const { t } = useTranslation();
  const conditionId = useId();
  const { plant } = shelvedPlant;
  const isSilent = plant.statuses.includes("OFFLINE");

  return (
    <li id={`plant-row-${plant.id}`} className={`shelf-plant${highlighted ? " shelf-plant--highlighted" : ""}`}>
      <div className="shelf-plant__identity">
        <div className="shelf-plant__pot">
          <PotDrawing
            shape={getPlantFoliageShape(plant)}
            potDepthClass={plant.potDepthClass}
            moisture={isSilent ? null : plant.humidityPercent}
            previousMoisture={previousMoisture}
            threshold={plant.threshold}
            hasSensor={!plant.statuses.includes("NO_SENSOR")}
            faded={isSilent}
          />
        </div>
        <h3 className="shelf-plant__name">
          {/* The CSS stretches this button over the pot, so the pot opens the plant too. */}
          <button type="button" onClick={() => onOpenPlant(plant)}>
            {plant.name}
          </button>
          {plant.is_outdoor && (
            <Tooltip label={t("dashboard.plant.outdoor")} withArrow>
              <span className="shelf-plant__outdoor" role="img" aria-label={t("dashboard.plant.outdoor")}>
                <IconSun size={16} color="var(--terracotta-600)" />
              </span>
            </Tooltip>
          )}
        </h3>
      </div>
      <PlantCondition id={conditionId} shelvedPlant={shelvedPlant} />
      <div className="shelf-plant__actions">
        <PlantCareActions
          shelvedPlant={shelvedPlant}
          rainDay={rainDay}
          conditionId={conditionId}
          {...careHandlers}
        />
      </div>
    </li>
  );
}
