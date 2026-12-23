import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDebouncedValue } from "@mantine/hooks";
import type { PlantOverview, PlantSpecies } from "@/types";
import { fetchPlantSpeciesDetail, searchPlantSpecies } from "@/services/plantSpeciesService";
import { getErrorMessage } from "@/utils/error";

/** How long typing must pause before species are searched. */
const SPECIES_SEARCH_DELAY_MS = 300;

/** Holds the fewest letters worth searching species for. */
const MIN_SPECIES_SEARCH_LENGTH = 2;

/** Holds one species the person can pick in the species field. */
export interface PlantSpeciesOption {
  value: string;
  label: string;
  scientificName: string | null;
}

const hydrateFromSummary = (plant: PlantOverview): PlantSpecies | null => {
  if (!plant.species) return null;
  return {
    ...plant.species,
    commonNames: plant.species.displayName ? [plant.species.displayName] : [],
    minEnvHumidity: null,
    maxEnvHumidity: null,
    sourceUpdatedAt: null,
    createdAt: plant.createdAt,
    updatedAt: plant.createdAt,
  };
};

interface UsePlantSpeciesSelectionParams {
  opened: boolean;
}

export function usePlantSpeciesSelection({ opened }: UsePlantSpeciesSelectionParams) {
  const [speciesQuery, setSpeciesQuery] = useState("");
  const [speciesResults, setSpeciesResults] = useState<PlantSpeciesOption[]>([]);
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<string | null>(null);
  const [selectedSpecies, setSelectedSpecies] = useState<PlantSpecies | null>(null);
  const [useSpeciesImage, setUseSpeciesImage] = useState(false);
  // The text whose search has finished, so the field shows a spinner until the typed text is searched.
  const [searchedQuery, setSearchedQuery] = useState<string | null>(null);
  const [speciesDetailLoading, setSpeciesDetailLoading] = useState(false);
  const [speciesError, setSpeciesError] = useState<string | null>(null);
  const searchReqRef = useRef(0);
  const detailReqRef = useRef(0);

  const selectedSpeciesLabel = useMemo(
    () => (
      selectedSpecies?.displayName
      ?? selectedSpecies?.scientificName
      ?? selectedSpecies?.sourceSpeciesId
      ?? ""
    ),
    [selectedSpecies],
  );

  const clearSpeciesSelection = useCallback(() => {
    setSpeciesQuery("");
    setSpeciesResults([]);
    setSelectedSpeciesId(null);
    setSelectedSpecies(null);
    setUseSpeciesImage(false);
    setSpeciesError(null);
  }, []);

  const initializeSpecies = useCallback((plant: PlantOverview | null) => {
    if (plant) {
      const prefilledSpecies = hydrateFromSummary(plant);
      setSelectedSpecies(prefilledSpecies);
      setSelectedSpeciesId(prefilledSpecies?.sourceSpeciesId ?? null);
      setSpeciesQuery(prefilledSpecies?.displayName ?? prefilledSpecies?.scientificName ?? "");
      setUseSpeciesImage(false);
      // The species field shows its choice only when the choice is among its options.
      setSpeciesResults(
        prefilledSpecies
          ? [{
              value: prefilledSpecies.sourceSpeciesId,
              label: prefilledSpecies.displayName ?? prefilledSpecies.scientificName ?? prefilledSpecies.sourceSpeciesId,
              scientificName: prefilledSpecies.scientificName,
            }]
          : [],
      );
      setSpeciesError(null);
      return;
    }

    clearSpeciesSelection();
    setSpeciesDetailLoading(false);
  }, [clearSpeciesSelection]);

  const handleSpeciesSearchChange = useCallback((value: string) => {
    setSpeciesQuery(value);
    setSpeciesError(null);
    if (value.trim().length < MIN_SPECIES_SEARCH_LENGTH) setSpeciesResults([]);
    if (selectedSpeciesId && value.trim() !== selectedSpeciesLabel) {
      setSelectedSpeciesId(null);
      setSelectedSpecies(null);
      setUseSpeciesImage(false);
      setSearchedQuery(null);
    }
  }, [selectedSpeciesId, selectedSpeciesLabel]);

  const typedQuery = speciesQuery.trim();
  const [pausedQuery] = useDebouncedValue(typedQuery, SPECIES_SEARCH_DELAY_MS);
  const isSearchAllowed = opened && !selectedSpeciesId;
  const speciesSearchLoading =
    isSearchAllowed && typedQuery.length >= MIN_SPECIES_SEARCH_LENGTH && searchedQuery !== typedQuery;

  useEffect(() => {
    if (!isSearchAllowed || pausedQuery.length < MIN_SPECIES_SEARCH_LENGTH) return;

    const requestId = ++searchReqRef.current;
    void searchPlantSpecies(pausedQuery)
      .then((results) => {
        if (requestId !== searchReqRef.current) return;
        setSpeciesResults(
          results.map((item) => ({
            value: item.sourceSpeciesId,
            label: item.displayName ?? item.scientificName ?? item.sourceSpeciesId,
            scientificName: item.scientificName,
          })),
        );
      })
      .catch((error) => {
        if (requestId !== searchReqRef.current) return;
        setSpeciesError(getErrorMessage(error));
        setSpeciesResults([]);
      })
      .finally(() => {
        if (requestId === searchReqRef.current) setSearchedQuery(pausedQuery);
      });
  }, [pausedQuery, isSearchAllowed]);

  const handleSpeciesSelect = useCallback(async (sourceSpeciesId: string | null) => {
    setSelectedSpeciesId(sourceSpeciesId);
    setSpeciesError(null);
    if (!sourceSpeciesId) {
      setSelectedSpecies(null);
      setUseSpeciesImage(false);
      setSearchedQuery(null);
      return;
    }

    const requestId = ++detailReqRef.current;
    setSpeciesDetailLoading(true);

    try {
      const species = await fetchPlantSpeciesDetail(sourceSpeciesId);
      if (requestId !== detailReqRef.current) return;
      setSelectedSpecies(species);
      setSpeciesQuery(species.displayName ?? species.scientificName ?? species.sourceSpeciesId);
      setUseSpeciesImage(false);
    } catch (error) {
      if (requestId !== detailReqRef.current) return;
      setSpeciesError(getErrorMessage(error));
      setSelectedSpecies(null);
      setSelectedSpeciesId(null);
    } finally {
      if (requestId === detailReqRef.current) {
        setSpeciesDetailLoading(false);
      }
    }
  }, []);

  return {
    speciesQuery,
    speciesResults,
    selectedSpeciesId,
    selectedSpecies,
    useSpeciesImage,
    speciesSearchLoading,
    speciesDetailLoading,
    speciesError,
    setUseSpeciesImage,
    clearSpeciesSelection,
    initializeSpecies,
    handleSpeciesSearchChange,
    handleSpeciesSelect,
  };
}
