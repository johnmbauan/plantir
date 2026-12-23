import { Stepper, Button, Group } from "@mantine/core";
import { useTranslation } from "react-i18next";
import SetupWizardModal from "@/components/sensors/SetupWizard/SetupWizardModal";
import DeviceCalibrationWizard from "@/components/sensors/DeviceCalibrationWizard";
import type { PlantAssignmentOption } from "@/components/sensors/PlantAssignmentSelect/plantOptions";
import PrepareStep from "./steps/PrepareStep";
import ConnectStep from "./steps/ConnectStep";
import WaitingStep from "./steps/WaitingStep";
import CompletedStep from "./steps/CompletedStep";
import { REGISTRATION_STEP, useRegistrationWizard } from "./useRegistrationWizard";

interface Props {
  opened: boolean;
  onClose: () => void;
  plantOptions: PlantAssignmentOption[];
  onRegistered: () => void;
  /** Runs after the new sensor is calibrated from the last step. Registering it already ran onRegistered. */
  onCalibrated?: () => void;
  onFinished?: () => void;
  /** The plant to choose at the start, such as the plant whose page asked for a sensor. */
  initialPlantId?: number | null;
  /** Opens the form to enter a serial number by hand, after the wizard closes. */
  onUseSerialNumber?: () => void;
}

/**
 * Guides the person through setting up a sensor: choosing its plant, connecting it with a setup code,
 * and waiting for it to register. At the end it offers to calibrate the new sensor.
 */
export default function DeviceRegistrationWizard({
  opened,
  onClose,
  plantOptions,
  onRegistered,
  onCalibrated,
  onFinished,
  onUseSerialNumber,
  initialPlantId = null,
}: Props) {
  const { t } = useTranslation();
  const wizard = useRegistrationWizard({ opened, onClose, onRegistered, onFinished, initialPlantId });
  const { activeStep } = wizard;
  const isOnFirstStep = activeStep === REGISTRATION_STEP.prepare;
  const isNextDisabled =
    (activeStep === REGISTRATION_STEP.connect && (!wizard.pairing || wizard.isPairingLoading))
    || activeStep === REGISTRATION_STEP.waiting;

  return (
    <>
      <SetupWizardModal
        opened={opened}
        onClose={wizard.close}
        title={t("registrationWizard.title")}
        closeLabel={t("common.close")}
        activeStep={activeStep}
        onStepClick={wizard.setActiveStep}
        actions={
          activeStep < REGISTRATION_STEP.completed ? (
            <>
              <Button variant="default" onClick={isOnFirstStep ? wizard.close : wizard.goToPreviousStep}>
                {isOnFirstStep ? t("common.cancel") : t("common.back")}
              </Button>
              <Button onClick={wizard.goToNextStep} disabled={isNextDisabled}>
                {activeStep === REGISTRATION_STEP.connect ? t("registrationWizard.connect.pressedSave") : t("common.next")}
              </Button>
            </>
          ) : (
            <Group justify="space-between" w="100%" className="dialog-actions">
              <Button variant="default" onClick={wizard.close}>
                {t("registrationWizard.completed.skipForNow")}
              </Button>
              <Button onClick={wizard.calibrateRegisteredSensor} disabled={!wizard.registeredDeviceId}>
                {t("registrationWizard.completed.calibrateSensor")}
              </Button>
            </Group>
          )
        }
      >
        <Stepper.Step label={t("registrationWizard.steps.prepare")}>
          <PrepareStep
            plantOptions={plantOptions}
            plantId={wizard.plantId}
            onPlantChange={wizard.pickPlant}
            onUseSerialNumber={onUseSerialNumber && (() => {
              wizard.close();
              onUseSerialNumber();
            })}
          />
        </Stepper.Step>

        <Stepper.Step label={t("registrationWizard.steps.connect")}>
          <ConnectStep pairing={wizard.pairing} loading={wizard.isPairingLoading} onGenerate={() => void wizard.generateSetupCode()} />
        </Stepper.Step>

        <Stepper.Step label={t("registrationWizard.steps.waiting")}>
          <WaitingStep
            timedOut={wizard.hasWaitingTimedOut}
            error={wizard.waitingError}
            onKeepWaiting={wizard.keepWaiting}
            onRegenerateCode={wizard.makeNewSetupCode}
          />
        </Stepper.Step>

        <Stepper.Completed>
          <CompletedStep registeredSerial={wizard.registeredSerial} />
        </Stepper.Completed>
      </SetupWizardModal>

      <DeviceCalibrationWizard
        opened={wizard.calibrationDeviceId != null}
        onClose={wizard.closeCalibration}
        deviceId={wizard.calibrationDeviceId}
        onCalibrated={onCalibrated}
      />
    </>
  );
}
