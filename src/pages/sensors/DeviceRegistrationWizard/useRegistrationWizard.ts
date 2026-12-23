import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { createPairingBundle, fetchPairingTokenStatus } from "@/services/deviceService";
import { evaluateAndToastUnlocks } from "@/services/achievementService";
import { useAuth } from "@/context/AuthContext";
import { usePolling } from "@/hooks/usePolling";
import type { PairingBundle } from "@/types";
import { getErrorMessage } from "@/utils/error";
import { showErrorToast } from "@/utils/toasts";
import { forgetSetupProgress, readSavedSetupProgress, saveSetupProgress } from "./savedSetupProgress";

const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS = 3 * 60 * 1000;

/** Lists the steps of setup, in order: choosing a plant, connecting the sensor with the setup code, waiting for it, and done. */
export const REGISTRATION_STEP = {
  prepare: 0,
  connect: 1,
  waiting: 2,
  completed: 3,
} as const;

interface RegistrationWizardOptions {
  opened: boolean;
  onClose: () => void;
  onRegistered: () => void;
  onFinished?: () => void;
  /** Holds the plant to choose at the start, such as the plant whose page asked for a sensor. */
  initialPlantId: number | null;
}

/**
 * Runs the steps of setting up a sensor:
 * - It makes a setup code when the connect step is first reached, and waits for the sensor to use it.
 * - It saves where setup is, so it continues after the page reloads.
 * - It hands the new sensor to the calibration wizard when the person asks for it.
 */
export function useRegistrationWizard({ opened, onClose, onRegistered, onFinished, initialPlantId }: RegistrationWizardOptions) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  // Continues from where setup was when the page was closed, with the same setup code.
  const [savedProgress] = useState(() => (userId ? readSavedSetupProgress(userId) : null));
  const [activeStep, setActiveStep] = useState<number>(savedProgress?.step ?? REGISTRATION_STEP.prepare);
  // Undefined until the person picks a plant, or clears the field, in the first step.
  const [pickedPlantId, setPickedPlantId] = useState<string | null | undefined>(savedProgress ? savedProgress.plantId : undefined);
  const plantId = pickedPlantId === undefined ? (initialPlantId != null ? String(initialPlantId) : null) : pickedPlantId;
  const [pairing, setPairing] = useState<PairingBundle | null>(savedProgress?.pairing ?? null);
  const [isPairingLoading, setIsPairingLoading] = useState(false);
  const [registeredSerial, setRegisteredSerial] = useState<string | null>(null);
  const [registeredDeviceId, setRegisteredDeviceId] = useState<number | null>(null);
  // Kept outside resetState so the calibration wizard can open after registration closes.
  const [calibrationDeviceId, setCalibrationDeviceId] = useState<number | null>(null);
  const [hasWaitingTimedOut, setHasWaitingTimedOut] = useState(false);
  const [waitingError, setWaitingError] = useState<string | null>(null);
  const [pollGeneration, setPollGeneration] = useState(0);
  const didRegisterRef = useRef(false);
  const finishAfterCalibrationRef = useRef(false);

  const resetState = useCallback(() => {
    forgetSetupProgress();
    setActiveStep(REGISTRATION_STEP.prepare);
    setPickedPlantId(undefined);
    setPairing(null);
    setIsPairingLoading(false);
    setRegisteredSerial(null);
    setRegisteredDeviceId(null);
    setHasWaitingTimedOut(false);
    setWaitingError(null);
    setPollGeneration(0);
  }, []);

  /** Tells the page that setup ended, once, and only when a sensor was registered. */
  const notifyFinishedIfRegistered = () => {
    if (!didRegisterRef.current) return;
    didRegisterRef.current = false;
    onFinished?.();
  };

  /** Closes setup and forgets its progress. Setup ends now, unless the new sensor's calibration is still to come. */
  const close = () => {
    resetState();
    onClose();
    if (!finishAfterCalibrationRef.current) notifyFinishedIfRegistered();
  };

  useEffect(() => {
    if (userId && pairing) saveSetupProgress({ userId, step: activeStep, plantId, pairing });
  }, [userId, activeStep, plantId, pairing]);

  const generateSetupCode = useCallback(async () => {
    setIsPairingLoading(true);
    try {
      const result = await createPairingBundle(plantId ? Number(plantId) : null);
      setPairing(result);
      setHasWaitingTimedOut(false);
      setWaitingError(null);
    } catch (err) {
      console.error(err);
      showErrorToast(err);
    } finally {
      setIsPairingLoading(false);
    }
  }, [plantId]);

  useEffect(() => {
    if (!opened) return;
    if (activeStep === REGISTRATION_STEP.connect && !pairing && !isPairingLoading) {
      // Makes one setup code when the connect step is first reached.
      void generateSetupCode();
    }
  }, [opened, activeStep, pairing, isPairingLoading, generateSetupCode]);

  usePolling({
    isEnabled: opened && activeStep === REGISTRATION_STEP.waiting && pairing !== null,
    intervalMs: POLL_INTERVAL_MS,
    timeoutMs: POLL_TIMEOUT_MS,
    restartKey: pollGeneration,
    onTimeout: () => setHasWaitingTimedOut(true),
    poll: async () => {
      if (!pairing) return "stop";
      try {
        const result = await fetchPairingTokenStatus(pairing.tokenId);
        if (result.used) {
          setRegisteredSerial(result.serialNumber ?? null);
          setRegisteredDeviceId(result.deviceId ?? null);
          forgetSetupProgress();
          setActiveStep(REGISTRATION_STEP.completed);
          didRegisterRef.current = true;
          onRegistered();
          void evaluateAndToastUnlocks(t);
          return "stop";
        }
        if (result.failed) {
          setWaitingError(
            result.failureReason === "device_owned_by_another_user"
              ? t("registrationWizard.waiting.ownedByAnother")
              : t("registrationWizard.waiting.registrationFailed"),
          );
          return "stop";
        }
        return "continue";
      } catch (err) {
        console.error(err);
        setWaitingError(getErrorMessage(err));
        return "stop";
      }
    },
  });

  /** Waits for the sensor again, from the start of a new timeout. */
  const keepWaiting = () => {
    setHasWaitingTimedOut(false);
    setWaitingError(null);
    setPollGeneration((generation) => generation + 1);
  };

  /** Goes back to the connect step with no setup code, so a new one is made. */
  const makeNewSetupCode = () => {
    setActiveStep(REGISTRATION_STEP.connect);
    setPairing(null);
  };

  const goToNextStep = () => {
    // Waiting for the sensor starts with no timeout and no error from an earlier wait.
    setHasWaitingTimedOut(false);
    setWaitingError(null);
    setActiveStep((current) => Math.min(current + 1, REGISTRATION_STEP.completed));
  };

  const goToPreviousStep = () => setActiveStep((current) => Math.max(current - 1, REGISTRATION_STEP.prepare));

  /** Closes setup and opens the calibration wizard for the new sensor. Without its id, setup just ends. */
  const calibrateRegisteredSensor = () => {
    const deviceId = registeredDeviceId;
    finishAfterCalibrationRef.current = Boolean(deviceId);
    resetState();
    onClose();
    if (deviceId) setCalibrationDeviceId(deviceId);
    else notifyFinishedIfRegistered();
  };

  /** Closes the calibration wizard, and ends setup when it was waiting for it. */
  const closeCalibration = () => {
    setCalibrationDeviceId(null);
    if (finishAfterCalibrationRef.current) {
      finishAfterCalibrationRef.current = false;
      notifyFinishedIfRegistered();
    }
  };

  return {
    activeStep,
    setActiveStep,
    plantId,
    pickPlant: setPickedPlantId,
    pairing,
    isPairingLoading,
    generateSetupCode,
    hasWaitingTimedOut,
    waitingError,
    keepWaiting,
    makeNewSetupCode,
    registeredSerial,
    registeredDeviceId,
    goToNextStep,
    goToPreviousStep,
    close,
    calibrateRegisteredSensor,
    calibrationDeviceId,
    closeCalibration,
  };
}
