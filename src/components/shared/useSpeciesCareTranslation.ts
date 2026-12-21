import { useEffect, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { fetchSpeciesTranslation, type SpeciesCareTranslation } from "@/services/plantSpeciesService";

/** Holds the care texts of a species in the person's language, and whether they are still being translated. */
interface TranslatedSpeciesCare {
  care: SpeciesCareTranslation;
  isTranslating: boolean;
}

/**
 * Gets the care texts of a species in the person's language.
 * The texts come in English; in another language they are translated, and stay in English when that fails.
 */
export function useSpeciesCareTranslation(
  species: SpeciesCareTranslation & { sourceSpeciesId?: string },
): TranslatedSpeciesCare {
  const { locale } = useLanguage();
  const [translation, setTranslation] = useState<SpeciesCareTranslation | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const sourceSpeciesId = species.sourceSpeciesId;

  useEffect(() => {
    if (locale === "en" || !sourceSpeciesId) return;

    let cancelled = false;
    setIsTranslating(true);

    fetchSpeciesTranslation(sourceSpeciesId, locale)
      .then((result) => {
        if (!cancelled) setTranslation(result);
      })
      .catch(() => {
        // The texts stay in English.
      })
      .finally(() => {
        if (!cancelled) setIsTranslating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sourceSpeciesId, locale]);

  const isTranslated = locale !== "en" && sourceSpeciesId && translation;
  return { care: isTranslated ? translation : species, isTranslating };
}
