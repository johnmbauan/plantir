import { useCallback } from "react";
import { useAsyncData } from "@/hooks/useAsyncData";
import { fetchPlant } from "@/services/plantService";

/**
 * Loads a plant once, for the page that edits it. The plant is null when it is not in the person's list.
 * Unlike the Plants page it does not follow new readings, which would reset the form while the person types.
 */
export function usePlantForEditing(plantId: number) {
  const loadPlant = useCallback(async () => {
    try {
      return await fetchPlant(plantId);
    } catch (error) {
      console.error("Failed to load the plant:", error);
      throw error;
    }
  }, [plantId]);
  const { data, status, reload } = useAsyncData(loadPlant);

  const retry = useCallback(() => void reload(), [reload]);

  return { plant: data ?? null, loadState: status, retry };
}
