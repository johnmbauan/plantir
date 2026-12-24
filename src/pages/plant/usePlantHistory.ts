import { useCallback } from "react";
import { useAsyncData } from "@/hooks/useAsyncData";
import { fetchPlantHistory, type PlantHistory } from "@/services/plantService";

/** Holds the moisture and battery history of a plant and when it was read. */
interface LoadedPlantHistory extends PlantHistory {
  /** When the history was read, in milliseconds since 1970, so the charts end where the readings end. */
  loadedAt: number;
}

/**
 * Loads the moisture and battery of a plant over the last 90 days, and loads them again when the plant
 * gets a new reading. A history that is already on screen stays there when a later load fails.
 */
export function usePlantHistory(plantId: number, latestReadingTime: string | null) {
  const loadHistory = useCallback(async (): Promise<LoadedPlantHistory> => {
    try {
      return { ...(await fetchPlantHistory(plantId)), loadedAt: Date.now() };
    } catch (error) {
      console.error("Failed to load the plant history:", error);
      throw error;
    }
  }, [plantId]);
  const { data, status, reload } = useAsyncData(loadHistory, {
    keepsDataWhileLoading: true,
    reloadKey: latestReadingTime,
  });

  const retry = useCallback(() => void reload(), [reload]);

  return {
    moisturePoints: data?.moisture ?? [],
    batteryPoints: data?.battery ?? [],
    loadedAt: data?.loadedAt ?? 0,
    loadState: status,
    retry,
  };
}
