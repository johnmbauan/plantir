import { invokeEdgeFunction } from "@/services/edgeFunctionClient";
import type { PlantSpecies, SpeciesCare } from "@/types";

/** Holds one species the search found. */
export interface PlantSpeciesSearchItem {
  source: string;
  sourceSpeciesId: string;
  scientificName: string | null;
  displayName: string | null;
  imageUrl: string | null;
}

/** Holds the answer of the species search. */
interface SearchAnswer {
  results?: PlantSpeciesSearchItem[];
}

/** Holds the answer of the species detail lookup. */
interface DetailAnswer {
  species?: PlantSpecies;
}

/** Holds the answer of the care translation. */
interface TranslationAnswer {
  translation?: SpeciesCare;
}

/** Searches the species catalogue by name. A query shorter than two letters finds nothing. */
export async function searchPlantSpecies(query: string, limit = 8): Promise<PlantSpeciesSearchItem[]> {
  const normalizedQuery = query.trim();
  if (normalizedQuery.length < 2) return [];

  const answer = await invokeEdgeFunction<SearchAnswer | null>("plant-species-search", {
    q: normalizedQuery,
    limit,
  });
  return Array.isArray(answer?.results) ? answer.results : [];
}

/** Fetches everything the catalogue knows about a species, caching it in the database. */
export async function fetchPlantSpeciesDetail(sourceSpeciesId: string): Promise<PlantSpecies> {
  const normalizedId = sourceSpeciesId.trim();
  if (!normalizedId) throw new Error("sourceSpeciesId is required");

  const answer = await invokeEdgeFunction<DetailAnswer | null>("plant-species-detail", {
    sourceSpeciesId: normalizedId,
  });
  if (!answer?.species) throw new Error("Invalid species detail response");
  return answer.species;
}

/**
 * Fetches a species' care advice translated into the given language, or null when the language is
 * English or no translation is known.
 */
export async function fetchSpeciesTranslation(sourceSpeciesId: string, locale: string): Promise<SpeciesCare | null> {
  const normalizedId = sourceSpeciesId.trim();
  if (!normalizedId || locale === "en") return null;

  const answer = await invokeEdgeFunction<TranslationAnswer | null>("translate-species-care", {
    sourceSpeciesId: normalizedId,
    locale,
  });
  return answer?.translation ?? null;
}
