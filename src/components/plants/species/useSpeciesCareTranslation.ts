import { useCallback } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { useAsyncData } from "@/hooks/useAsyncData";
import { fetchSpeciesTranslation } from "@/services/plantSpeciesService";
import type { SpeciesCare } from "@/types";

/** Holds the care texts of a species in the person's language, and whether they are still being translated. */
interface TranslatedSpeciesCare {
  care: SpeciesCare;
  isTranslating: boolean;
}

/** Gets the five care texts of a species, with null for any it does not have. */
function getSpeciesCare(species: Partial<SpeciesCare>): SpeciesCare {
  return {
    sunlight: species.sunlight ?? null,
    soil: species.soil ?? null,
    watering: species.watering ?? null,
    fertilization: species.fertilization ?? null,
    pruning: species.pruning ?? null,
  };
}

/**
 * Gets the care texts of a species in the person's language.
 * The texts come in English; in another language they are translated, and stay in English when that fails.
 */
export function useSpeciesCareTranslation(
  species: Partial<SpeciesCare> & { sourceSpeciesId?: string },
): TranslatedSpeciesCare {
  const { locale } = useLanguage();
  const sourceSpeciesId = species.sourceSpeciesId;

  const loadTranslation = useCallback(
    async () => (sourceSpeciesId ? fetchSpeciesTranslation(sourceSpeciesId, locale) : null),
    [sourceSpeciesId, locale],
  );
  const translation = useAsyncData(loadTranslation, { isEnabled: locale !== "en" && Boolean(sourceSpeciesId) });

  // When the translation fails or is missing, the texts stay in English.
  return { care: translation.data ?? getSpeciesCare(species), isTranslating: translation.isLoading };
}
