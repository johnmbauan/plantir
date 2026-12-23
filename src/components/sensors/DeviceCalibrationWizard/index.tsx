import { Modal, Stepper, Button, Group } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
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
  const isPhone = useMediaQuery("(max-width: 47.99em)");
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
    <Modal
      opened={opened}
      onClose={handleClose}
      title={t("calibrationWizard.title")}
      size="lg"
      fullScreen={isPhone}
      classNames={{ content: "setup-wizard" }}
      closeOnClickOutside={false}
      closeButtonProps={{ "aria-label": t("calibrationWizard.closeAria") }}
    >
      <Stepper
        active={step}
        allowNextStepsSelect={false}
        size="sm"
        iconSize={22}
        wrap={false}
        className="setup-stepper"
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
      </Stepper>

      <Group justify="space-between" mt="xl" className="dialog-actions setup-wizard__actions">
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
      </Group>
    </Modal>
  );
}
