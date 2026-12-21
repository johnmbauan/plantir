import DeviceCalibrationWizard from "@/components/DeviceCalibrationWizard";
import PlantDeleteModal from "@/components/PlantDeleteModal";
import PlantFormModal from "@/components/PlantFormModal";
import SensorRestartHelpModal from "@/components/SensorRestartHelpModal";
import { markOnboardingStepComplete } from "@/services/onboardingService";
import type { LastDialogByKind, PlantDialog } from "@/pages/dashboard/usePlantDialog";

interface PlantActionDialogsProps {
  currentDialog: PlantDialog | null;
  lastDialogByKind: LastDialogByKind;
  onOpenDialog: (dialog: PlantDialog) => void;
  onClose: () => void;
  onPlantsChanged: () => void;
}

/**
 * Shows the dialogs of the Plants page: adding, editing and deleting a plant, calibrating a sensor,
 * and the steps to wake up a sensor that stopped sending readings.
 */
export default function PlantActionDialogs({
  currentDialog,
  lastDialogByKind,
  onOpenDialog,
  onClose,
  onPlantsChanged,
}: PlantActionDialogsProps) {
  const isOpen = (kind: PlantDialog["kind"]) => currentDialog?.kind === kind;
  const editingPlant = lastDialogByKind.plantForm?.plant ?? null;

  function handlePlantSaved() {
    onPlantsChanged();
    // Only a new plant completes the first step of getting started.
    if (editingPlant == null) void markOnboardingStepComplete("plants");
  }

  return (
    <>
      <PlantFormModal
        opened={isOpen("plantForm")}
        onClose={onClose}
        editingPlant={editingPlant}
        onSaved={handlePlantSaved}
        onDelete={(plant) => onOpenDialog({ kind: "deletePlant", plant })}
      />
      <PlantDeleteModal
        opened={isOpen("deletePlant")}
        onClose={onClose}
        plant={lastDialogByKind.deletePlant?.plant ?? null}
        onDeleted={onPlantsChanged}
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
