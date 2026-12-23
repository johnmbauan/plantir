import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useFirstSensorOnboarding } from './useFirstSensorOnboarding';

const navigate = vi.fn();
const markOnboardingStepComplete = vi.fn();

vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }));
vi.mock('@/services/onboardingService', () => ({
  markOnboardingStepComplete: (...args: unknown[]) => markOnboardingStepComplete(...args),
}));

/** Lets the promises that are already settled run their callbacks. */
async function flushPromises() {
  await act(async () => {
    await Promise.resolve();
  });
}

describe('useFirstSensorOnboarding', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    markOnboardingStepComplete.mockResolvedValue({ newlyCompleted: true, dismissed: false });
  });

  it('goes back to the plants after the first sensor', async () => {
    const { result } = renderHook(() => useFirstSensorOnboarding());

    act(() => result.current.recordSensorAdded());
    act(() => result.current.returnToPlantsIfFirstSensor());

    expect(markOnboardingStepComplete).toHaveBeenCalledWith('devices');
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/plants'));
  });

  it('stays when the sensor is not the first', async () => {
    markOnboardingStepComplete.mockResolvedValue({ newlyCompleted: false, dismissed: false });
    const { result } = renderHook(() => useFirstSensorOnboarding());

    act(() => result.current.recordSensorAdded());
    act(() => result.current.returnToPlantsIfFirstSensor());
    await flushPromises();

    expect(navigate).not.toHaveBeenCalled();
  });

  it('stays when no sensor was added', async () => {
    const { result } = renderHook(() => useFirstSensorOnboarding());

    act(() => result.current.returnToPlantsIfFirstSensor());
    await flushPromises();

    expect(navigate).not.toHaveBeenCalled();
  });

  it('waits for the calibration that follows the first sensor', async () => {
    const { result } = renderHook(() => useFirstSensorOnboarding());

    act(() => result.current.recordSensorAdded());
    act(() => result.current.waitForCalibration());
    act(() => result.current.finishUnlessCalibrating());
    await flushPromises();
    expect(navigate).not.toHaveBeenCalled();

    act(() => result.current.finishAfterCalibration());

    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/plants'));
  });

  it('does nothing after a calibration it was not waiting for', async () => {
    const { result } = renderHook(() => useFirstSensorOnboarding());

    act(() => result.current.recordSensorAdded());
    act(() => result.current.finishAfterCalibration());
    await flushPromises();

    expect(navigate).not.toHaveBeenCalled();
  });
});
