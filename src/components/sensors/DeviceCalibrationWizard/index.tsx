import { Stepper, Button } from "@mantine/core";
import SetupWizardModal from "@/components/sensors/SetupWizard/SetupWizardModal";
import { useTranslation } from "react-i18next";
import { useCalibrationWizard } from "./hooks/useCalibrationWizard";
import PrepareStep from "./steps/PrepareStep";
import WakeDeviceStep from "./steps/WakeDeviceStep";
import ReadingStep from "./steps/ReadingStep";
import CalibrationCompleteStep from "./steps/CalibrationCompleteStep";

interface Props {
  opened: boolean;
  onClose: () => void;
  deviceId: number | null;
  onCalibrated?: () => void;
}

export default function DeviceCalibrationWizard({ opened, onClose, deviceId, onCalibrated }: Props) {
  const { t } = useTranslation();
  const {
    step,
    calibrationStarting,
    timedOut,
    calibrationExpired,
    countdownKey,
    lastReading,
    listeningStartedAt,
    saving,
    isCompleted,
    isAutoAdvanceStep,
    handleClose,
    handleNext,
    restartCalibration,
  } = useCalibrationWizard({ opened, deviceId, onClose, onCalibrated });
  const readingStepProps = { lastReading, listeningStartedAt, calibrationExpired, timedOut, countdownKey, saving };

  return (
    <SetupWizardModal
      opened={opened}
      onClose={handleClose}
      title={t("calibrationWizard.title")}
      closeLabel={t("calibrationWizard.closeAria")}
      activeStep={step}
      actions={
        <>
          {isCompleted ? (
            <Button fullWidth onClick={handleClose}>
              {t("common.done")}
            </Button>
          ) : isAutoAdvanceStep ? (
            <Button
              fullWidth
              variant={timedOut || calibrationExpired ? "filled" : "default"}
              onClick={restartCalibration}
            >
              {t("calibrationWizard.restart")}
            </Button>
          ) : (
            <>
              <Button variant="default" onClick={handleClose}>
                {t("common.cancel")}
              </Button>
              <Button
                onClick={() => void handleNext()}
                loading={calibrationStarting}
                disabled={!deviceId}
              >
                {t("calibrationWizard.startCalibration")}
              </Button>
            </>
          )}
        </>
      }
    >
      <Stepper.Step label={t("calibrationWizard.steps.prepare")}>
        <PrepareStep />
      </Stepper.Step>

      <Stepper.Step label={t("calibrationWizard.steps.wakeDevice")}>
        <WakeDeviceStep calibrationExpired={calibrationExpired} timedOut={timedOut} />
      </Stepper.Step>

      <Stepper.Step label={t("calibrationWizard.steps.dryReading")}>
        <ReadingStep target="dry" {...readingStepProps} />
      </Stepper.Step>

      <Stepper.Step label={t("calibrationWizard.steps.wetReading")}>
        <ReadingStep target="wet" {...readingStepProps} />
      </Stepper.Step>

      <Stepper.Completed>
        <CalibrationCompleteStep />
      </Stepper.Completed>
    </SetupWizardModal>
  );
}
