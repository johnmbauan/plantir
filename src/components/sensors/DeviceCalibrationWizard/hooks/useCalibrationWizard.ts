import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { notifications } from "@mantine/notifications";
import {
  startCalibrationMode,
  clearCalibrationMode,
  fetchLatestCalibrationReading,
  saveCalibrationValues,
  fetchIsCalibrationModeActive,
} from "@/services/deviceService";
import type { CalibrationReading } from "@/types";
import { getErrorMessage } from "@/utils/error";
import { isValidDryReading, isValidWetReading } from "../calibrationValidation";
import { STEP, isPollingStep } from "../calibrationSteps";

const POLL_INTERVAL_MS = 2000;
const READING_TIMEOUT_MS = 3 * 60 * 1000;

/** A reading the step did not accept, with the moment this page received it. */
export interface ReceivedCalibrationReading {
  rawValue: number;
  /** Milliseconds since 1970 on this device's clock, so "seconds ago" does not depend on the server's clock. */
  receivedAt: number;
}

interface Options {
  opened: boolean;
  deviceId: number | null;
  onClose: () => void;
  onCalibrated?: () => void;
}

export function useCalibrationWizard({ opened, deviceId, onClose, onCalibrated }: Options) {
  const { t } = useTranslation();
  // --- UI / flow state ---
  const [step, setStep] = useState(STEP.PREPARE as number);
  const [calibrationStarting, setCalibrationStarting] = useState(false);
  const [calibrationStarted, setCalibrationStarted] = useState(false);
  const [dryValue, setDryValue] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  // --- Polling status surfaced to step UIs ---
  const [timedOut, setTimedOut] = useState(false);
  const [calibrationExpired, setCalibrationExpired] = useState(false);
  const [countdownKey, setCountdownKey] = useState(0);
  const [lastReading, setLastReading] = useState<ReceivedCalibrationReading | null>(null);
  // When the first reading arrived: the sensor listens for two minutes from then.
  const [listeningStartedAt, setListeningStartedAt] = useState<number | null>(null);

  // ISO timestamp: only accept readings newer than this. Updating this state
  // remounts the poll effect (resets timeout / rejected flags).
  const [pollingSince, setPollingSince] = useState<string | null>(null);

  // Refs mirror values the interval callback must read without stale closures.
  const pollingSinceRef = useRef<string | null>(null);
  const readingArrivedAtRef = useRef<number | null>(null);
  const stepRef = useRef(step);
  const dryValueRef = useRef(dryValue);
  const calibrationStartedRef = useRef(calibrationStarted);

  useEffect(() => {
    stepRef.current = step;
  }, [step]);

  useEffect(() => {
    dryValueRef.current = dryValue;
  }, [dryValue]);

  useEffect(() => {
    calibrationStartedRef.current = calibrationStarted;
  }, [calibrationStarted]);

  const beginPollingFrom = useCallback((isoTimestamp: string) => {
    pollingSinceRef.current = isoTimestamp;
    setPollingSince(isoTimestamp);
  }, []);

  const resetState = useCallback(() => {
    setStep(STEP.PREPARE);
    setCalibrationStarting(false);
    setCalibrationStarted(false);
    setPollingSince(null);
    setDryValue(null);
    setTimedOut(false);
    setSaving(false);
    setCountdownKey(0);
    setCalibrationExpired(false);
    setLastReading(null);
    setListeningStartedAt(null);
    pollingSinceRef.current = null;
    readingArrivedAtRef.current = null;
  }, []);

  const handleClose = useCallback(() => {
    if (deviceId && calibrationStarted && step < STEP.COMPLETE) {
      clearCalibrationMode(deviceId).catch((err) => {
        console.error("Failed to clear calibration mode on close:", err);
      });
    }
    resetState();
    onClose();
  }, [deviceId, calibrationStarted, step, resetState, onClose]);

  /** Return to the prepare step so the user can start calibration again. */
  const restartCalibration = useCallback(() => {
    setTimedOut(false);
    setCalibrationExpired(false);
    setDryValue(null);
    setLastReading(null);
    setListeningStartedAt(null);
    setStep(STEP.PREPARE);
    setCalibrationStarted(false);
    setPollingSince(null);
    pollingSinceRef.current = null;
  }, []);

  /**
   * Keeps an out-of-range reading so the step can show where it landed and how to move the
   * sensor, then skips it on the next poll. Only the ref changes: calling setPollingSince would
   * restart the poll effect and its timeout.
   */
  const rejectReading = useCallback((reading: CalibrationReading) => {
    pollingSinceRef.current = reading.createdAt;
    setLastReading({ rawValue: reading.rawValue, receivedAt: Date.now() });
    setCountdownKey((k) => k + 1);
  }, []);

  const saveWetReading = useCallback(async (reading: CalibrationReading) => {
    const currentDryValue = dryValueRef.current;
    if (currentDryValue === null || !deviceId) return;

    beginPollingFrom(reading.createdAt);
    setSaving(true);

    try {
      await saveCalibrationValues(deviceId, currentDryValue, reading.rawValue);
      onCalibrated?.();
      setStep(STEP.COMPLETE);
    } catch (err) {
      notifications.show({
        color: "red",
        title: t("calibrationWizard.saveErrorTitle"),
        message: getErrorMessage(err),
      });
    } finally {
      setSaving(false);
    }
  }, [deviceId, onCalibrated, beginPollingFrom, t]);

  // Poll while on wake / dry / wet steps. Handles timeout, mode expiry, and
  // advancing when a valid reading arrives.
  useEffect(() => {
    if (!opened || !deviceId || !pollingSince || calibrationExpired) return;
    if (!isPollingStep(step)) return;

    readingArrivedAtRef.current = Date.now();
    const resetTimer = window.setTimeout(() => {
      setTimedOut(false);
    }, 0);

    const intervalId = window.setInterval(async () => {
      if (
        readingArrivedAtRef.current !== null &&
        Date.now() - readingArrivedAtRef.current > READING_TIMEOUT_MS
      ) {
        window.clearInterval(intervalId);
        setTimedOut(true);
        return;
      }

      try {
        if (calibrationStartedRef.current) {
          const active = await fetchIsCalibrationModeActive(deviceId);
          if (!active) {
            window.clearInterval(intervalId);
            setCalibrationExpired(true);
            return;
          }
        }

        const since = pollingSinceRef.current ?? pollingSince;
        const reading = await fetchLatestCalibrationReading(deviceId, since);
        if (!reading) return;

        await handlePolledReading(reading, intervalId);
      } catch (err) {
        console.error("Calibration poll error:", err);
      }
    }, POLL_INTERVAL_MS);

    async function handlePolledReading(
      reading: CalibrationReading,
      intervalId: number,
    ) {
      const currentStep = stepRef.current;

      // First reading after start = device is awake → move to dry reading.
      if (currentStep === STEP.WAKE_DEVICE) {
        setListeningStartedAt(Date.now());
        beginPollingFrom(reading.createdAt);
        setStep(STEP.DRY_READING);
        return;
      }

      if (currentStep === STEP.DRY_READING) {
        if (isValidDryReading(reading.rawValue)) {
          setDryValue(reading.rawValue);
          setLastReading(null);
          beginPollingFrom(reading.createdAt);
          setStep(STEP.WET_READING);
        } else {
          rejectReading(reading);
        }
        return;
      }

      if (currentStep === STEP.WET_READING) {
        if (isValidWetReading(reading.rawValue)) {
          window.clearInterval(intervalId);
          await saveWetReading(reading);
        } else {
          rejectReading(reading);
        }
      }
    }

    return () => {
      window.clearTimeout(resetTimer);
      window.clearInterval(intervalId);
    };
  }, [
    opened,
    deviceId,
    step,
    pollingSince,
    calibrationExpired,
    rejectReading,
    saveWetReading,
    beginPollingFrom,
  ]);

  const handleNext = useCallback(async () => {
    if (step !== STEP.PREPARE || !deviceId || calibrationStarting) return;

    setCalibrationStarting(true);
    try {
      await startCalibrationMode(deviceId);
      beginPollingFrom(new Date().toISOString());
      setCalibrationStarted(true);
      setStep(STEP.WAKE_DEVICE);
    } catch (err) {
      notifications.show({ color: "red", title: t("common.error"), message: getErrorMessage(err) });
    } finally {
      setCalibrationStarting(false);
    }
  }, [step, deviceId, calibrationStarting, beginPollingFrom, t]);

  return {
    step,
    calibrationStarting,
    timedOut,
    calibrationExpired,
    countdownKey,
    lastReading,
    listeningStartedAt,
    saving,
    isCompleted: step >= STEP.COMPLETE,
    isAutoAdvanceStep: isPollingStep(step),
    handleClose,
    handleNext,
    restartCalibration,
  };
}
