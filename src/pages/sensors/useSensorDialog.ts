import type { Device } from "@/types";
import { useSingleOpenDialog } from "@/hooks/useSingleOpenDialog";

/** Names a dialog of the Sensors page, with the sensor it is about. */
export type SensorDialog =
  | { kind: "setUpSensor" }
  /** Edits a sensor, or adds one by its serial number when there is no sensor yet. */
  | { kind: "editSensor"; device: Device | null }
  | { kind: "deleteSensor"; device: Device }
  | { kind: "calibrateSensor"; device: Device };

/** Keeps track of which dialog of the Sensors page is open. Only one is open at a time. */
export function useSensorDialog(initialDialog: SensorDialog | null) {
  return useSingleOpenDialog<SensorDialog>(initialDialog);
}
