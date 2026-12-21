import { useTranslation } from "react-i18next";
import { isTakenCareOf, type PlantShelf, type ShelfName, type ShelvedPlant } from "@/utils/plantShelves";
import type { RainDay } from "@/utils/rainForecast";
import { capitalizeFirstLetter } from "@/utils/text";

/** Larger numbers are written in digits. */
const LARGEST_NUMBER_IN_WORDS = 9;

type Translate = ReturnType<typeof useTranslation>["t"];

function getPlantsOnShelf(shelves: PlantShelf[], name: ShelfName): ShelvedPlant[] {
  return shelves.find((shelf) => shelf.name === name)?.plants ?? [];
}

function getHeadline(shelves: PlantShelf[], thirstyPlants: ShelvedPlant[], t: Translate): string {
  if (thirstyPlants.length === 1) return t("dashboard.heading.oneThirsty", { name: thirstyPlants[0].plant.name });

  if (thirstyPlants.length > 1) {
    const count = thirstyPlants.length;
    const number = count <= LARGEST_NUMBER_IN_WORDS ? t(`dashboard.heading.numbers.${count}`) : String(count);
    return capitalizeFirstLetter(t("dashboard.heading.manyThirsty", { number }));
  }

  if (shelves.every((shelf) => shelf.name === "cantTell")) return t("dashboard.heading.noReadings");
  return getPlantsOnShelf(shelves, "today").length > 0
    ? t("dashboard.heading.nothingElse")
    : t("dashboard.heading.nobodyThirsty");
}

/** Finds the one thing worth adding to the headline: rain that is due, or plants nobody measures. */
function getExplanation(
  shelves: PlantShelf[],
  thirstyPlants: ShelvedPlant[],
  rainDay: RainDay | null,
  t: Translate,
): string | null {
  const outdoorPlants = thirstyPlants.filter(({ plant }) => plant.is_outdoor);
  if (rainDay && outdoorPlants.length > 0) {
    const key = rainDay === "today" ? "dashboard.heading.rainToday" : "dashboard.heading.rainTomorrow";
    return t(key, { count: outdoorPlants.length, name: outdoorPlants[0].plant.name });
  }

  const unmeasuredPlants = getPlantsOnShelf(shelves, "cantTell");
  if (thirstyPlants.length > 0 || unmeasuredPlants.length === 0 || shelves.length === 1) return null;
  return t("dashboard.heading.withoutReading", {
    count: unmeasuredPlants.length,
    name: unmeasuredPlants[0].plant.name,
  });
}

/** Sums up the dashboard in one sentence, so nobody has to look at every plant. */
export default function ThirstHeading({ shelves, rainDay }: { shelves: PlantShelf[]; rainDay: RainDay | null }) {
  const { t } = useTranslation();
  const thirstyPlants = getPlantsOnShelf(shelves, "today").filter((plant) => !isTakenCareOf(plant));
  const explanation = getExplanation(shelves, thirstyPlants, rainDay, t);

  return (
    <div role="status">
      <h1 className="dashboard-heading__headline">{getHeadline(shelves, thirstyPlants, t)}</h1>
      {explanation && <p className="dashboard-heading__explanation">{explanation}</p>}
    </div>
  );
}
