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
import { usePolling, type PollOutcome } from "@/hooks/usePolling";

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
  // starts the polling over, with a new timeout.
  const [pollingSince, setPollingSince] = useState<string | null>(null);

  // Refs mirror values a poll must read after it has awaited the server.
  const pollingSinceRef = useRef<string | null>(null);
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

  /** Accepts only readings newer than the given time, and starts waiting with a new timeout. */
  const beginPollingFrom = useCallback((isoTimestamp: string) => {
    pollingSinceRef.current = isoTimestamp;
    setPollingSince(isoTimestamp);
    setTimedOut(false);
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
   * start the polling over with a new timeout.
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

  /** Acts on a reading the sensor sent while a step waits for one, and says whether to keep asking. */
  async function handlePolledReading(reading: CalibrationReading): Promise<PollOutcome> {
    const currentStep = stepRef.current;

    // First reading after start = device is awake → move to dry reading.
    if (currentStep === STEP.WAKE_DEVICE) {
      setListeningStartedAt(Date.now());
      beginPollingFrom(reading.createdAt);
      setStep(STEP.DRY_READING);
      return "continue";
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
      return "continue";
    }

    if (currentStep === STEP.WET_READING) {
      if (isValidWetReading(reading.rawValue)) {
        await saveWetReading(reading);
        return "stop";
      }
      rejectReading(reading);
    }
    return "continue";
  }

  // Asks for readings while on the wake, dry and wet steps. It gives up when no reading arrives
  // for three minutes, stops when calibration mode has expired, and starts over with a new
  // timeout whenever the step or the time it accepts readings from changes.
  usePolling({
    isEnabled: opened && deviceId !== null && pollingSince !== null && !calibrationExpired && isPollingStep(step),
    intervalMs: POLL_INTERVAL_MS,
    timeoutMs: READING_TIMEOUT_MS,
    restartKey: `${step}:${pollingSince}`,
    onTimeout: () => setTimedOut(true),
    poll: async () => {
      if (!deviceId) return "stop";
      try {
        if (calibrationStartedRef.current) {
          const active = await fetchIsCalibrationModeActive(deviceId);
          if (!active) {
            setCalibrationExpired(true);
            return "stop";
          }
        }

        const since = pollingSinceRef.current ?? pollingSince;
        if (!since) return "stop";
        const reading = await fetchLatestCalibrationReading(deviceId, since);
        if (!reading) return "continue";
        return await handlePolledReading(reading);
      } catch (err) {
        console.error("Calibration poll error:", err);
        return "continue";
      }
    },
  });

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
