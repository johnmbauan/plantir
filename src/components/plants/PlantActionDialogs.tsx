import PlantFormModal from "./PlantFormModal";
import PlantDeleteModal from "./PlantDeleteModal";
import DeviceCalibrationWizard from "@/components/sensors/DeviceCalibrationWizard";
import SensorRestartHelpModal from "./SensorRestartHelpModal";
import { markOnboardingStepComplete } from "@/services/onboardingService";
import type { LastDialogByKind, PlantDialog } from "./usePlantDialog";

interface PlantActionDialogsProps {
  currentDialog: PlantDialog | null;
  lastDialogByKind: LastDialogByKind;
  /** Opens another dialog in place of the current one, such as deleting the plant being edited. */
  onOpenDialog: (dialog: PlantDialog) => void;
  onClose: () => void;
  onPlantsChanged: () => void;
  /** Runs after a plant is deleted, in place of onPlantsChanged. A plant's page uses it to leave the page. */
  onPlantDeleted?: () => void;
}

/**
 * Shows the dialogs of the Plants page and of a plant's page: adding, editing and deleting a plant,
 * calibrating a sensor, and the steps to wake up a sensor that stopped sending readings.
 */
export default function PlantActionDialogs({
  currentDialog,
  lastDialogByKind,
  onOpenDialog,
  onClose,
  onPlantsChanged,
  onPlantDeleted,
}: PlantActionDialogsProps) {
  const isOpen = (kind: PlantDialog["kind"]) => currentDialog?.kind === kind;
  const editedPlant = lastDialogByKind.editPlant?.plant ?? null;

  function handlePlantAdded() {
    onPlantsChanged();
    // Adding a plant completes the first step of getting started.
    void markOnboardingStepComplete("plants");
  }

  return (
    <>
      <PlantFormModal opened={isOpen("addPlant")} plant={null} onClose={onClose} onSaved={handlePlantAdded} />
      <PlantFormModal
        opened={isOpen("editPlant")}
        plant={editedPlant}
        onClose={onClose}
        onSaved={onPlantsChanged}
        onDelete={editedPlant ? () => onOpenDialog({ kind: "deletePlant", plant: editedPlant }) : undefined}
      />
      <PlantDeleteModal
        opened={isOpen("deletePlant")}
        onClose={onClose}
        plant={lastDialogByKind.deletePlant?.plant ?? null}
        onDeleted={onPlantDeleted ?? onPlantsChanged}
      />
      <DeviceCalibrationWizard
        opened={isOpen("calibrateSensor")}
        onClose={onClose}
        deviceId={lastDialogByKind.calibrateSensor?.deviceId ?? null}
        onCalibrated={onPlantsChanged}
      />
      <SensorRestartHelpModal
        opened={isOpen("restartSensor")}
        onClose={onClose}
        plant={lastDialogByKind.restartSensor?.plant ?? null}
      />
    </>
  );
}
