import { Button, Skeleton, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { PlantOverview, PlantSpeciesSummary, SpeciesCare } from "@/types";
import { useSpeciesCareTranslation } from "@/components/plants/species/useSpeciesCareTranslation";
import { getSpeciesName } from "@/utils/plantDisplay";
import { capitalizeFirstLetter } from "@/utils/text";
import type { Translate } from "@/i18n/translate";

/** Holds one piece of care guidance: what it is about, and what to do. */
interface CareEntry {
  topic: string;
  guidance: string;
}

/** Joins sentences into one text, ending each with a full stop when the source left it out. */
function joinSentences(sentences: Array<string | null>): string {
  return sentences
    .filter((sentence): sentence is string => Boolean(sentence?.trim()))
    .map((sentence) => sentence.trim())
    .map((sentence, index, all) => (index < all.length - 1 && !/[.!?]$/.test(sentence) ? `${sentence}.` : sentence))
    .join(" ");
}

/**
 * Lists the care guidance of a species, leaving out what is not known.
 * The water entry also gives the moisture the species likes, and the temperature entry its range.
 */
function getCareEntries(species: PlantSpeciesSummary, care: SpeciesCare, speciesName: string, t: Translate): CareEntry[] {
  const { minSoilMoisture, maxSoilMoisture, minTemperatureCelsius, maxTemperatureCelsius } = species;
  const moistureRange =
    minSoilMoisture != null && maxSoilMoisture != null
      ? t("plantPage.careMoistureRange", { species: speciesName, min: minSoilMoisture, max: maxSoilMoisture })
      : null;
  const temperatureRange =
    minTemperatureCelsius != null && maxTemperatureCelsius != null
      ? t("plantPage.careTemperatureRange", { min: minTemperatureCelsius, max: maxTemperatureCelsius })
      : null;
  const water = joinSentences([care.watering, moistureRange]);

  const entries: Array<[string, string | null]> = [
    [t("plantPage.careLight"), care.sunlight],
    [t("plantPage.careWater"), water || null],
    [t("plantPage.careTemperature"), temperatureRange],
    [t("plantPage.careSoil"), care.soil],
    [t("plantPage.careFeeding"), care.fertilization],
    [t("plantPage.carePruning"), care.pruning],
  ];
  return entries.flatMap(([topic, guidance]) => (guidance ? [{ topic, guidance }] : []));
}

/** Lists how to look after the species of the plant, in the person's language. */
function SpeciesCareList({ plant, species }: { plant: PlantOverview; species: PlantSpeciesSummary }) {
  const { t } = useTranslation();
  const { care, isTranslating } = useSpeciesCareTranslation(species);
  const speciesName = capitalizeFirstLetter(getSpeciesName(plant) ?? "");

  if (isTranslating) {
    return (
      <div className="plant-page__care-loading">
        <Text size="sm" c="dimmed">{t("species.translationLoading")}</Text>
        <Skeleton height={12} radius="sm" />
        <Skeleton height={12} radius="sm" width="80%" />
      </div>
    );
  }

  const entries = getCareEntries(species, care, speciesName, t);
  if (entries.length === 0) return <Text>{t("plantPage.careNoGuidance", { species: speciesName })}</Text>;

  return (
    <dl className="plant-page__care-list">
      {entries.map((entry) => (
        <div key={entry.topic} className="plant-page__care-entry">
          <dt>{entry.topic}</dt>
          <dd>{entry.guidance}</dd>
        </div>
      ))}
    </dl>
  );
}

interface PlantCareSectionProps {
  plant: PlantOverview;
  /** Opens the dialog that edits the plant, where the person can choose its species. */
  onChooseSpecies: () => void;
}

/** Shows how to look after the plant, or asks for its species when it has none. */
export default function PlantCareSection({ plant, onChooseSpecies }: PlantCareSectionProps) {
  const { t } = useTranslation();

  return (
    <section className="plant-page__card" aria-labelledby="plant-care-title">
      <h2 id="plant-care-title" className="section-title plant-page__card-title">{t("plantPage.careTitle")}</h2>
      {plant.species ? (
        <SpeciesCareList plant={plant} species={plant.species} />
      ) : (
        <>
          <Text>{t("plantPage.careNoSpecies")}</Text>
          <Button onClick={onChooseSpecies} variant="default" mt="md">
            {t("plantPage.chooseSpecies")}
          </Button>
        </>
      )}
    </section>
  );
}
