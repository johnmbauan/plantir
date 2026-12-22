import { useCallback, useRef, useState } from "react";

/** Where an automatic save stands: nothing yet, under way, done, or refused. */
export type SaveState = "idle" | "saving" | "saved" | "failed";

/**
 * Tracks automatic saves for one part of Settings. `runSave` runs a save and reports its state;
 * when saves overlap, only the latest one decides what the person sees.
 */
export function useSaveStatus() {
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const latestSaveIdRef = useRef(0);

  const runSave = useCallback(async (save: () => Promise<void>): Promise<boolean> => {
    latestSaveIdRef.current += 1;
    const saveId = latestSaveIdRef.current;
    setSaveState("saving");
    try {
      await save();
      if (saveId === latestSaveIdRef.current) setSaveState("saved");
      return true;
    } catch (err) {
      console.error("Failed to save settings:", err);
      if (saveId === latestSaveIdRef.current) setSaveState("failed");
      return false;
    }
  }, []);

  return { saveState, runSave };
}
