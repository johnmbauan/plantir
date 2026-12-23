import { useCallback, useState } from "react";
import { useDebouncedValue } from "@mantine/hooks";
import { useTranslation } from "react-i18next";
import { useAsyncData } from "@/hooks/useAsyncData";
import type { GeocodingResult } from "@/services/weatherService";
import { searchCities } from "@/services/weatherService";

/** How long typing must pause before the city is searched. */
const CITY_SEARCH_DELAY_MS = 400;

/** Holds the typed city, the cities found for it, and ways to change or search it. */
interface UseCitySearchReturn {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  searchResults: GeocodingResult[];
  searching: boolean;
  noResults: boolean;
  handleSearch: () => void;
}

/**
 * Searches cities as the person types, once typing pauses. Enter or the search button searches
 * the typed text at once. A failed search shows no cities.
 */
export function useCitySearch(): UseCitySearchReturn {
  const { i18n } = useTranslation();
  const [searchQuery, setSearchQuery] = useState("");
  const typedQuery = searchQuery.trim();
  const [pausedQuery] = useDebouncedValue(typedQuery, CITY_SEARCH_DELAY_MS);
  const [submittedQuery, setSubmittedQuery] = useState("");
  const queryToSearch = submittedQuery === typedQuery ? typedQuery : pausedQuery;

  const searchCitiesForQuery = useCallback(
    () => searchCities(queryToSearch, i18n.language),
    [queryToSearch, i18n.language],
  );
  const search = useAsyncData(searchCitiesForQuery, { isEnabled: typedQuery !== "" && queryToSearch !== "" });
  const { reload: searchAgain } = search;

  const handleSearch = useCallback(() => {
    if (!typedQuery) return;
    if (queryToSearch === typedQuery) void searchAgain();
    else setSubmittedQuery(typedQuery);
  }, [typedQuery, queryToSearch, searchAgain]);

  return {
    searchQuery,
    setSearchQuery,
    searchResults: search.data ?? [],
    searching: search.isLoading,
    noResults: search.status === "ready" && search.data?.length === 0,
    handleSearch,
  };
}
