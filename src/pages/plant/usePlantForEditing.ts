import { useCallback, useEffect, useState } from "react";
import { fetchPlants } from "@/services/plantService";
import type { EnrichedPlant } from "@/types";

/** Holds the plant to edit, or null when it is not in the person's list, and whether it loaded. */
interface PlantForEditingState {
  plant: EnrichedPlant | null;
  loadState: "loading" | "ready" | "failed";
}

/**
 * Loads a plant once, for the page that edits it.
 * Unlike the Plants page it does not follow new readings, which would reset the form while the person types.
 */
export function usePlantForEditing(plantId: number) {
  const [state, setState] = useState<PlantForEditingState>({ plant: null, loadState: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    fetchPlants().then(
      (plants) => {
        if (isCurrent) setState({ plant: plants.find((plant) => plant.id === plantId) ?? null, loadState: "ready" });
      },
      (error: unknown) => {
        console.error("Failed to load the plant:", error);
        if (isCurrent) setState({ plant: null, loadState: "failed" });
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [plantId, attempt]);

  const retry = useCallback(() => {
    setState({ plant: null, loadState: "loading" });
    setAttempt((previous) => previous + 1);
  }, []);

  return { ...state, retry };
}
