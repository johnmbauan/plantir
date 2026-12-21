import AddPlantModal from "@/components/AddPlantModal";
import DeviceCalibrationWizard from "@/components/DeviceCalibrationWizard";
import SensorRestartHelpModal from "@/components/SensorRestartHelpModal";
import { markOnboardingStepComplete } from "@/services/onboardingService";
import type { LastDialogByKind, PlantDialog } from "@/pages/dashboard/usePlantDialog";

interface PlantActionDialogsProps {
  currentDialog: PlantDialog | null;
  lastDialogByKind: LastDialogByKind;
  onClose: () => void;
  onPlantsChanged: () => void;
}

/**
 * Shows the dialogs of the Plants page and of a plant's page: adding a plant, calibrating a sensor,
 * and the steps to wake up a sensor that stopped sending readings.
 */
export default function PlantActionDialogs({
  currentDialog,
  lastDialogByKind,
  onClose,
  onPlantsChanged,
}: PlantActionDialogsProps) {
  const isOpen = (kind: PlantDialog["kind"]) => currentDialog?.kind === kind;

  function handlePlantAdded() {
    onPlantsChanged();
    // Adding a plant completes the first step of getting started.
    void markOnboardingStepComplete("plants");
  }

  return (
    <>
      <AddPlantModal opened={isOpen("addPlant")} onClose={onClose} onAdded={handlePlantAdded} />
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
