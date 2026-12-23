import { useCallback } from "react";
import { useAsyncData } from "@/hooks/useAsyncData";
import { fetchMoistureHistory } from "@/services/plantService";
import type { MeasurementPoint } from "@/types";

/** Holds the moisture history of a plant and when it was read. */
interface MoistureHistory {
  points: MeasurementPoint[];
  /** When the history was read, in milliseconds since 1970, so the chart ends where the readings end. */
  loadedAt: number;
}

/**
 * Loads the moisture of a plant over the last 90 days, and loads it again when the plant gets a new reading.
 * A history that is already on screen stays there when a later load fails.
 */
export function usePlantMoistureHistory(plantId: number, latestReadingTime: string | null) {
  const loadHistory = useCallback(async (): Promise<MoistureHistory> => {
    try {
      return { points: await fetchMoistureHistory(plantId), loadedAt: Date.now() };
    } catch (error) {
      console.error("Failed to load the moisture history:", error);
      throw error;
    }
  }, [plantId]);
  const { data, status, reload } = useAsyncData(loadHistory, {
    keepsDataWhileLoading: true,
    reloadKey: latestReadingTime,
  });

  const retry = useCallback(() => void reload(), [reload]);

  return { points: data?.points ?? [], loadedAt: data?.loadedAt ?? 0, loadState: status, retry };
}
