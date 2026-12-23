import { useCallback, useEffect, useEffectEvent } from "react";
import { useSearchParams } from "react-router-dom";
import type { PlantOverview, PlantStatus } from "@/types";
import { isPlantStatus } from "@/constants/plantStatus";
import { useConsumeSearchParam, useRemoveSearchParam } from "@/hooks/useConsumeSearchParam";

/** Names the plants the list shows: every plant, or only the plants with one status. */
export type PlantsFilter = PlantStatus | "all";

/** Holds how long to wait before scrolling, so the row or the widget is on screen first. */
const SCROLL_DELAY_MS = 100;
/** Holds how long the plant of a notification stays highlighted before the address is cleared. */
const HIGHLIGHT_DURATION_MS = 4000;

/** Holds what the plants page tells the hook about the list. */
export interface PlantsPageAddressOptions {
  /** Whether the plants are still loading, so the highlighted row is not there yet. */
  isLoading: boolean;
  /** Holds the plants on screen. The page scrolls to the highlighted plant again when they change. */
  plants: PlantOverview[];
  /** Opens the form to add a plant, which the getting-started list links to. */
  onAddPlantRequested: () => void;
  /** Runs when the highlight of a notification's plant ends and the address is cleared. */
  onHighlightEnded: () => void;
}

/** Holds what the address of the plants page asks for, and ways to change it. */
export interface PlantsPageAddress {
  /** Holds the plant a notification links to, which stays in the list whatever the filters. */
  highlightedPlantId: number | null;
  /** Holds the status filter, which lives in the address so a notification can link to it. */
  activeFilter: PlantsFilter;
  setActiveFilter: (filter: PlantsFilter) => void;
  /** Whether the getting-started list asked the person to set their location. */
  isLocationSetupRequested: boolean;
  /** Removes the location request from the address once the location is set. */
  clearLocationSetupRequest: () => void;
}

/** Scrolls the element with the given id into view after a short wait, and returns the wait's timer. */
function scrollIntoViewSoon(elementId: string, block: ScrollLogicalPosition): number {
  return window.setTimeout(() => {
    document.getElementById(elementId)?.scrollIntoView({ behavior: "smooth", block });
  }, SCROLL_DELAY_MS);
}

/**
 * Reads and changes what the address of the plants page asks for. Links from notifications and
 * from the getting-started list put these parameters there:
 * - `filter`: shows only the plants with one status.
 * - `highlightPlant`: highlights a plant and scrolls to it, then clears the address after a few seconds.
 * - `addPlant=1`: opens the form to add a plant once, then leaves the address.
 * - `setLocation=1`: scrolls to the weather widget and asks for a location until one is set.
 */
export function usePlantsPageAddress({
  isLoading,
  plants,
  onAddPlantRequested,
  onHighlightEnded,
}: PlantsPageAddressOptions): PlantsPageAddress {
  const [searchParams, setSearchParams] = useSearchParams();
  const removeSearchParam = useRemoveSearchParam();
  const endHighlight = useEffectEvent(onHighlightEnded);

  const highlightedPlantId = Number(searchParams.get("highlightPlant")) || null;
  const filterInAddress = searchParams.get("filter");
  const activeFilter: PlantsFilter = isPlantStatus(filterInAddress) ? filterInAddress : "all";
  const isLocationSetupRequested = searchParams.get("setLocation") === "1";

  const setActiveFilter = useCallback(
    (filter: PlantsFilter) => {
      setSearchParams(
        (params) => {
          if (filter === "all") params.delete("filter");
          else params.set("filter", filter);
          return params;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const clearLocationSetupRequest = useCallback(() => {
    if (isLocationSetupRequested) removeSearchParam("setLocation");
  }, [isLocationSetupRequested, removeSearchParam]);

  useConsumeSearchParam("addPlant", (value) => {
    if (value === "1") onAddPlantRequested();
  });

  useEffect(() => {
    if (!isLocationSetupRequested) return;
    const scrollTimer = scrollIntoViewSoon("weather-widget", "start");
    return () => window.clearTimeout(scrollTimer);
  }, [isLocationSetupRequested]);

  useEffect(() => {
    if (!highlightedPlantId || isLoading) return;

    const scrollTimer = scrollIntoViewSoon(`plant-row-${highlightedPlantId}`, "center");
    // Clearing the address also clears the filter.
    const clearTimer = window.setTimeout(() => {
      endHighlight();
      setSearchParams({}, { replace: true });
    }, HIGHLIGHT_DURATION_MS);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [highlightedPlantId, isLoading, plants, setSearchParams]);

  return {
    highlightedPlantId,
    activeFilter,
    setActiveFilter,
    isLocationSetupRequested,
    clearLocationSetupRequest,
  };
}
