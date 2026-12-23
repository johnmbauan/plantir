import { useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { PLANTS_PATH } from "@/constants/routes";
import { markOnboardingStepComplete } from "@/services/onboardingService";

/**
 * Sends the person back to their plants once they finish adding their first sensor, so the getting
 * started list can show the next step. When calibration follows the new sensor, it waits for that first.
 */
export function useFirstSensorOnboarding() {
  const navigate = useNavigate();
  // Holds whether adding this sensor completed the sensors step, once the server has said so.
  const isFirstSensorRef = useRef<Promise<boolean> | boolean>(false);
  const isWaitingForCalibrationRef = useRef(false);

  const returnToPlantsIfFirstSensor = useCallback(() => {
    void Promise.resolve(isFirstSensorRef.current).then((isFirstSensor) => {
      isFirstSensorRef.current = false;
      if (isFirstSensor) navigate(PLANTS_PATH);
    });
  }, [navigate]);

  /** Records that the person added a sensor, which completes the sensors step the first time. */
  const recordSensorAdded = useCallback(() => {
    isFirstSensorRef.current = markOnboardingStepComplete("devices").then((result) => result.newlyCompleted);
  }, []);

  /** Waits for the calibration that follows the new sensor before going back to the plants. */
  const waitForCalibration = useCallback(() => {
    isWaitingForCalibrationRef.current = true;
  }, []);

  /** Goes back to the plants after the first sensor, unless its calibration is still to come. */
  const finishUnlessCalibrating = useCallback(() => {
    if (!isWaitingForCalibrationRef.current) returnToPlantsIfFirstSensor();
  }, [returnToPlantsIfFirstSensor]);

  /** Goes back to the plants after the first sensor's calibration, when it was waiting for one. */
  const finishAfterCalibration = useCallback(() => {
    if (!isWaitingForCalibrationRef.current) return;
    isWaitingForCalibrationRef.current = false;
    returnToPlantsIfFirstSensor();
  }, [returnToPlantsIfFirstSensor]);

  return { recordSensorAdded, waitForCalibration, finishUnlessCalibrating, finishAfterCalibration, returnToPlantsIfFirstSensor };
}
