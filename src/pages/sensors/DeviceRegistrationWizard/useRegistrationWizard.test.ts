import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { REGISTRATION_STEP, useRegistrationWizard } from './useRegistrationWizard';

const createPairingBundle = vi.fn();
const fetchPairingTokenStatus = vi.fn();
const onClose = vi.fn();
const onRegistered = vi.fn();
const onFinished = vi.fn();
const signedInUser = { current: { id: 'user-1' } as { id: string } | null };

vi.mock('@/services/deviceService', () => ({
  createPairingBundle: (...args: unknown[]) => createPairingBundle(...args),
  fetchPairingTokenStatus: (...args: unknown[]) => fetchPairingTokenStatus(...args),
}));
vi.mock('@/services/achievementService', () => ({ evaluateAndToastUnlocks: vi.fn() }));
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: signedInUser.current }) }));
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }));

const SAVED_PROGRESS_KEY = 'plantir.sensorSetupProgress.v2';
const PAIRING = { tokenId: 'token-1', bundle: 'setup-code', expiresAt: '2099-01-01T00:00:00Z' };

function renderWizard(initialPlantId: number | null = null) {
  return renderHook(() => useRegistrationWizard({ opened: true, onClose, onRegistered, onFinished, initialPlantId }));
}

type Wizard = ReturnType<typeof renderWizard>['result'];

/** Goes on to the connect step and waits for the setup code. */
async function goToConnect(result: Wizard) {
  act(() => result.current.goToNextStep());
  await waitFor(() => expect(result.current.pairing).not.toBeNull());
}

/** Goes on to waiting for the sensor, once the setup code exists. */
async function goToWaiting(result: Wizard) {
  await goToConnect(result);
  act(() => result.current.goToNextStep());
  expect(result.current.activeStep).toBe(REGISTRATION_STEP.waiting);
}

/** Lets one poll run, two seconds after waiting started. */
async function runOnePoll() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2000);
  });
}

function readSavedProgress() {
  return JSON.parse(localStorage.getItem(SAVED_PROGRESS_KEY) ?? 'null');
}

describe('useRegistrationWizard', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.clearAllMocks();
    localStorage.clear();
    signedInUser.current = { id: 'user-1' };
    createPairingBundle.mockResolvedValue(PAIRING);
    fetchPairingTokenStatus.mockResolvedValue({ used: false, failed: false });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('makes a setup code for the chosen plant when the connect step is reached', async () => {
    const { result } = renderWizard(8);

    act(() => result.current.pickPlant('7'));
    await goToConnect(result);

    expect(createPairingBundle).toHaveBeenCalledTimes(1);
    expect(createPairingBundle).toHaveBeenCalledWith(7);
  });

  it('starts with the plant it was asked to choose', async () => {
    const { result } = renderWizard(8);

    expect(result.current.plantId).toBe('8');
    await goToConnect(result);
    expect(createPairingBundle).toHaveBeenCalledWith(8);
  });

  it('shows an error toast and no setup code when making one fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    createPairingBundle.mockRejectedValue(new Error('No connection'));
    const { notifications } = await import('@mantine/notifications');
    const { result } = renderWizard();

    act(() => result.current.goToNextStep());

    await waitFor(() => expect(notifications.show).toHaveBeenCalledWith(expect.objectContaining({ message: 'No connection' })));
    expect(result.current.pairing).toBeNull();
  });

  it('finishes when the sensor registers with the setup code', async () => {
    fetchPairingTokenStatus.mockResolvedValue({ used: true, serialNumber: 'SN-NEW', deviceId: 42 });
    const { result } = renderWizard();
    await goToWaiting(result);

    await runOnePoll();

    expect(result.current.activeStep).toBe(REGISTRATION_STEP.completed);
    expect(result.current.registeredSerial).toBe('SN-NEW');
    expect(result.current.registeredDeviceId).toBe(42);
    expect(onRegistered).toHaveBeenCalledTimes(1);
    expect(readSavedProgress()).toBeNull();
  });

  it('says when the sensor belongs to another account', async () => {
    fetchPairingTokenStatus.mockResolvedValue({ used: false, failed: true, failureReason: 'device_owned_by_another_user' });
    const { result } = renderWizard();
    await goToWaiting(result);

    await runOnePoll();

    expect(result.current.waitingError).toMatch(/already registered to a different account/i);
  });

  it('says when registration failed for another reason', async () => {
    fetchPairingTokenStatus.mockResolvedValue({ used: false, failed: true });
    const { result } = renderWizard();
    await goToWaiting(result);

    await runOnePoll();

    expect(result.current.waitingError).toMatch(/Registration failed/i);
  });

  it('says what went wrong when asking about the setup code fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchPairingTokenStatus.mockRejectedValue(new Error('Network error'));
    const { result } = renderWizard();
    await goToWaiting(result);

    await runOnePoll();

    expect(result.current.waitingError).toBe('Network error');
  });

  it('stops waiting after three minutes, and waits again when asked', async () => {
    const { result } = renderWizard();
    await goToWaiting(result);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3 * 60 * 1000 + 2000);
    });
    expect(result.current.hasWaitingTimedOut).toBe(true);

    fetchPairingTokenStatus.mockClear();
    act(() => result.current.keepWaiting());
    await runOnePoll();

    expect(result.current.hasWaitingTimedOut).toBe(false);
    expect(fetchPairingTokenStatus).toHaveBeenCalled();
  });

  it('goes back to the connect step with a new setup code when asked', async () => {
    const { result } = renderWizard();
    await goToWaiting(result);
    createPairingBundle.mockClear();

    act(() => result.current.makeNewSetupCode());

    expect(result.current.activeStep).toBe(REGISTRATION_STEP.connect);
    await waitFor(() => expect(createPairingBundle).toHaveBeenCalledTimes(1));
  });

  it('saves its progress once the setup code exists, and forgets it on close', async () => {
    const { result } = renderWizard(7);
    await goToConnect(result);
    expect(readSavedProgress()).toMatchObject({ userId: 'user-1', step: 1, plantId: '7' });

    act(() => result.current.close());

    expect(readSavedProgress()).toBeNull();
    expect(result.current.activeStep).toBe(REGISTRATION_STEP.prepare);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('continues from saved progress with the same setup code', () => {
    localStorage.setItem(SAVED_PROGRESS_KEY, JSON.stringify({ userId: 'user-1', step: 2, plantId: '7', pairing: PAIRING }));

    const { result } = renderWizard();

    expect(result.current.activeStep).toBe(REGISTRATION_STEP.waiting);
    expect(result.current.pairing).toEqual(PAIRING);
    expect(result.current.plantId).toBe('7');
  });

  it('does not continue setup that another account saved', () => {
    localStorage.setItem(SAVED_PROGRESS_KEY, JSON.stringify({ userId: 'someone-else', step: 2, plantId: null, pairing: PAIRING }));

    const { result } = renderWizard();

    expect(result.current.activeStep).toBe(REGISTRATION_STEP.prepare);
  });

  it('hands the new sensor to calibration, and ends setup when calibration closes', async () => {
    fetchPairingTokenStatus.mockResolvedValue({ used: true, serialNumber: 'SN-NEW', deviceId: 42 });
    const { result } = renderWizard();
    await goToWaiting(result);
    await runOnePoll();

    act(() => result.current.calibrateRegisteredSensor());
    expect(result.current.calibrationDeviceId).toBe(42);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onFinished).not.toHaveBeenCalled();

    act(() => result.current.closeCalibration());

    expect(result.current.calibrationDeviceId).toBeNull();
    expect(onFinished).toHaveBeenCalledTimes(1);
  });

  it('ends setup at once when the new sensor has no id to calibrate', async () => {
    fetchPairingTokenStatus.mockResolvedValue({ used: true, serialNumber: 'SN-NEW' });
    const { result } = renderWizard();
    await goToWaiting(result);
    await runOnePoll();

    act(() => result.current.calibrateRegisteredSensor());

    expect(result.current.calibrationDeviceId).toBeNull();
    expect(onFinished).toHaveBeenCalledTimes(1);
  });

  it('does not say setup finished when it closes before a sensor registered', () => {
    const { result } = renderWizard();

    act(() => result.current.close());

    expect(onFinished).not.toHaveBeenCalled();
  });
});
