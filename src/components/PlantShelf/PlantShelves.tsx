import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { getPlantFoliageShape } from "@/constants/foliage";
import type { EnrichedPlant } from "@/types";
import type { PlantShelf } from "@/utils/plantShelves";
import type { RainDay } from "@/utils/rainForecast";
import type { PlantCareHandlers } from "./PlantCareActions";
import { getPotGeometry } from "./potGeometry";
import ShelfPlant from "./ShelfPlant";
import "./PlantShelves.css";

interface PlantShelvesProps extends PlantCareHandlers {
  shelves: PlantShelf[];
  /** The moisture of each plant before the last load, so its pot can fill up from there. */
  previousMoistureByPlantId: Map<number, number | null>;
  rainDay: RainDay | null;
  /** Draws small pots, so that many plants fit on the screen. */
  compact: boolean;
  highlightedPlantId: number | null;
  onOpenPlant: (plant: EnrichedPlant) => void;
}

/**
 * Works out the height of the tallest drawing below the "today" shelf. Those shelves can stand next to
 * each other, and with room for the same height their boards line up.
 */
function getTallestPotHeight(shelves: PlantShelf[]): number {
  const heights = shelves
    .filter((shelf) => shelf.name !== "today")
    .flatMap((shelf) => shelf.plants)
    .map(({ plant }) => getPotGeometry(plant.potDepthClass, getPlantFoliageShape(plant)).height);
  return Math.max(0, ...heights);
}

/** Shows the plants on shelves, in the order in which they need water. */
export default function PlantShelves({
  shelves,
  previousMoistureByPlantId,
  rainDay,
  compact,
  highlightedPlantId,
  ...handlers
}: PlantShelvesProps) {
  const { t } = useTranslation();

  return (
    <div
      className={`plant-shelves${compact ? " plant-shelves--compact" : ""}`}
      style={{ "--tallest-pot": `${getTallestPotHeight(shelves)}px` } as CSSProperties}
    >
      {shelves.map(({ name, plants }) => (
        <section
          key={name}
          className={`plant-shelf${name === "today" ? " plant-shelf--today" : ""}`}
          style={{ "--plant-count": plants.length } as CSSProperties}
          aria-labelledby={`shelf-${name}`}
        >
          <h2 id={`shelf-${name}`} className="plant-shelf__name">
            {t(`dashboard.shelves.${name}`)}
          </h2>
          <ul className="plant-shelf__plants">
            {plants.map((shelvedPlant) => (
              <ShelfPlant
                key={shelvedPlant.plant.id}
                shelvedPlant={shelvedPlant}
                previousMoisture={previousMoistureByPlantId.get(shelvedPlant.plant.id) ?? null}
                rainDay={rainDay}
                highlighted={shelvedPlant.plant.id === highlightedPlantId}
                {...handlers}
              />
            ))}
          </ul>
          {name === "fineForNow" && <p className="plant-shelf__hint">{t("dashboard.shelves.fineForNowHint")}</p>}
        </section>
      ))}
    </div>
  );
}
