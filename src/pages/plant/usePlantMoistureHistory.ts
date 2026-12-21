import { useCallback, useEffect, useState } from "react";
import { fetchMoistureHistory } from "@/services/plantService";
import type { MeasurementPoint } from "@/types";

/** Holds the moisture history of a plant, whether it loaded, and when it was loaded. */
interface MoistureHistoryState {
  points: MeasurementPoint[];
  loadState: "loading" | "ready" | "failed";
  /** When the history was read, in milliseconds since 1970, so the chart ends where the readings end. */
  loadedAt: number;
}

/**
 * Loads the moisture of a plant over the last 90 days, and loads it again when the plant gets a new reading.
 * A history that is already on screen stays there when a later load fails.
 */
export function usePlantMoistureHistory(plantId: number, latestReadingTime: string | null) {
  const [state, setState] = useState<MoistureHistoryState>({ points: [], loadState: "loading", loadedAt: 0 });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    fetchMoistureHistory(plantId).then(
      (points) => {
        if (isCurrent) setState({ points, loadState: "ready", loadedAt: Date.now() });
      },
      (error: unknown) => {
        console.error("Failed to load the moisture history:", error);
        if (isCurrent) setState((previous) => ({ ...previous, loadState: previous.loadedAt ? "ready" : "failed" }));
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [plantId, latestReadingTime, attempt]);

  const retry = useCallback(() => {
    setState((previous) => ({ ...previous, loadState: "loading" }));
    setAttempt((previous) => previous + 1);
  }, []);

  return { ...state, retry };
}
