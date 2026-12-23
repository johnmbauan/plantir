import { useCallback, useState } from "react";
import type { EnrichedPlant } from "@/types";

/** Names a dialog of the Plants page or a plant's page, with the plant or sensor it is about. */
export type PlantDialog =
  | { kind: "addPlant" }
  | { kind: "calibrateSensor"; deviceId: number }
  | { kind: "restartSensor"; plant: EnrichedPlant };

/** Holds the last dialog of each kind that was opened. */
export type LastDialogByKind = {
  [Kind in PlantDialog["kind"]]?: Extract<PlantDialog, { kind: Kind }>;
};

/** Holds the dialog that is open now, and the last dialog of each kind. */
interface PlantDialogState {
  currentDialog: PlantDialog | null;
  lastDialogByKind: LastDialogByKind;
}

/**
 * Keeps track of which dialog of the Plants page or a plant's page is open. Only one is open at a time.
 * A dialog keeps showing what it was about while it closes, even when another one opens in its place.
 */
export function usePlantDialog() {
  const [state, setState] = useState<PlantDialogState>({ currentDialog: null, lastDialogByKind: {} });

  const openDialog = useCallback((dialog: PlantDialog) => {
    setState((previous) => ({
      currentDialog: dialog,
      lastDialogByKind: { ...previous.lastDialogByKind, [dialog.kind]: dialog },
    }));
  }, []);

  const closeDialog = useCallback(() => {
    setState((previous) => ({ ...previous, currentDialog: null }));
  }, []);

  return { ...state, openDialog, closeDialog };
}
