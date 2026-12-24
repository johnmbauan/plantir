import type { PlantOverview } from "@/types";
import { useSingleOpenDialog, type LastDialogOfEachKind } from "@/hooks/useSingleOpenDialog";

/** Names a dialog of the Plants page or a plant's page, with the plant or sensor it is about. */
export type PlantDialog =
  | { kind: "addPlant" }
  /** Edits a plant. It holds the plant as the page showed it, and the dialog reads the saved plant to fill its form. */
  | { kind: "editPlant"; plant: PlantOverview }
  | { kind: "deletePlant"; plant: PlantOverview }
  | { kind: "calibrateSensor"; deviceId: number }
  | { kind: "restartSensor"; plant: PlantOverview };

/** Holds the last plant dialog of each kind that was opened. */
export type LastDialogByKind = LastDialogOfEachKind<PlantDialog>;

/** Keeps track of which dialog of the Plants page or a plant's page is open. Only one is open at a time. */
export function usePlantDialog() {
  return useSingleOpenDialog<PlantDialog>();
}
