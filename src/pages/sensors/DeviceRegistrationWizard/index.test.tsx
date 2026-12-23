import '@/test/mocks/supabase';
import type { ComponentProps } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, within, waitFor } from '@/test/render';
import { notifications } from '@mantine/notifications';
import { buildSession } from '@/test/builders/session';
import { mockSession, resetSupabaseMocks } from '@/test/mocks/supabase';
import { useAuth } from '@/context/AuthContext';
import DeviceRegistrationWizard from './index';

const createPairingBundle = vi.fn();
const fetchPairingTokenStatus = vi.fn();
const onClose = vi.fn();
const onRegistered = vi.fn();
const onFinished = vi.fn();
const onCalibrated = vi.fn();

vi.mock('@/services/deviceService', () => ({
  createPairingBundle: (...args: unknown[]) => createPairingBundle(...args),
  fetchPairingTokenStatus: (...args: unknown[]) => fetchPairingTokenStatus(...args),
}));

vi.mock('@/components/sensors/DeviceCalibrationWizard', () => ({
  default: ({ opened, onClose: onCalibrationClose, onCalibrated }: { opened: boolean; onClose: () => void; onCalibrated?: () => void }) =>
    opened ? (
      <div role="dialog" aria-label="Calibration wizard">
        <button type="button" onClick={onCalibrated}>Finish calibration</button>
        <button type="button" onClick={onCalibrationClose}>Close calibration</button>
      </div>
    ) : null,
}));

vi.mock('@mantine/notifications', () => ({
  notifications: { show: vi.fn() },
}));

/** Shows the wizard once the person is signed in, as the signed-in pages do in the app. */
function WizardWhenSignedIn(props: ComponentProps<typeof DeviceRegistrationWizard>) {
  const { user } = useAuth();
  return user ? <DeviceRegistrationWizard {...props} /> : null;
}

function getDialog() {
  return screen.getByRole('dialog', { name: 'Set up a sensor' });
}

/** Goes from choosing a plant to the step with the instructions and the setup code. */
async function advanceToConnect(user: ReturnType<typeof userEvent.setup>) {
  const dialog = getDialog();
  await user.click(within(dialog).getByRole('button', { name: 'Next' }));
  await waitFor(() => expect(createPairingBundle).toHaveBeenCalled());
}

/** Goes on to waiting for the sensor, once the setup code exists. */
async function advanceToWaiting(user: ReturnType<typeof userEvent.setup>) {
  await advanceToConnect(user);
  const pressedSave = within(getDialog()).getByRole('button', { name: 'I pressed Save' });
  await waitFor(() => expect(pressedSave).toBeEnabled());
  await user.click(pressedSave);
}

describe('DeviceRegistrationWizard', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.clearAllMocks();
    resetSupabaseMocks();
    createPairingBundle.mockResolvedValue({
      tokenId: 'token-1',
      bundle: 'setup-code',
      expiresAt: '2026-07-06T14:00:00Z',
    });
    fetchPairingTokenStatus.mockResolvedValue({ used: false, failed: false });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders first step when opened', () => {
    renderWithProviders(
      <DeviceRegistrationWizard
        opened
        onClose={onClose}
        plantOptions={[{ value: '1', label: 'Monstera' }]}
        onRegistered={onRegistered}
      />,
    );

    const dialog = getDialog();
    expect(within(dialog).getByText(/registering a Plantir moisture sensor/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Next' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });

  it('closes, then opens the form to enter a serial number by hand', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onUseSerialNumber = vi.fn();
    renderWithProviders(
      <DeviceRegistrationWizard
        opened
        onClose={onClose}
        plantOptions={[]}
        onRegistered={onRegistered}
        onUseSerialNumber={onUseSerialNumber}
      />,
    );

    await user.click(within(getDialog()).getByRole('button', { name: 'I already have a serial number' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onUseSerialNumber).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when cancel is clicked on first step', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    renderWithProviders(
      <DeviceRegistrationWizard
        opened
        onClose={onClose}
        plantOptions={[]}
        onRegistered={onRegistered}
        onFinished={onFinished}
      />,
    );

    await user.click(within(getDialog()).getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onFinished).not.toHaveBeenCalled();
  });

  it('advances from prepare to the instructions and the setup code', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    renderWithProviders(
      <DeviceRegistrationWizard
        opened
        onClose={onClose}
        plantOptions={[]}
        onRegistered={onRegistered}
      />,
    );

    const dialog = getDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await waitFor(() => {
      expect(within(dialog).getByText('setup-code')).toBeInTheDocument();
    });
    expect(within(dialog).getByText(/Twist the cap a little to the left/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Copy the code' })).toBeInTheDocument();
  });

  it('waits for the setup code before offering to go on', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    let resolveBundle: (value: unknown) => void;
    createPairingBundle.mockImplementation(
      () => new Promise((resolve) => { resolveBundle = resolve; }),
    );

    renderWithProviders(
      <DeviceRegistrationWizard
        opened
        onClose={onClose}
        plantOptions={[]}
        onRegistered={onRegistered}
      />,
    );

    await user.click(within(getDialog()).getByRole('button', { name: 'Next' }));

    expect(within(getDialog()).getByRole('button', { name: 'I pressed Save' })).toBeDisabled();

    resolveBundle!({
      tokenId: 'token-1',
      bundle: 'setup-code',
      expiresAt: '2026-07-06T14:00:00Z',
    });

    await waitFor(() => {
      expect(within(getDialog()).getByRole('button', { name: 'I pressed Save' })).toBeEnabled();
    });
  });

  it('advances to completed step when pairing succeeds', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    fetchPairingTokenStatus.mockResolvedValue({
      used: true,
      serialNumber: 'SN-NEW',
      deviceId: 42,
    });

    renderWithProviders(
      <DeviceRegistrationWizard
        opened
        onClose={onClose}
        plantOptions={[]}
        onRegistered={onRegistered}
      />,
    );

    await advanceToWaiting(user);
    await vi.advanceTimersByTimeAsync(2000);

    await waitFor(() => {
      expect(onRegistered).toHaveBeenCalled();
      expect(within(getDialog()).getByText('SN-NEW')).toBeInTheDocument();
    });
  });

  it('opens calibration wizard after registration completes', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    fetchPairingTokenStatus.mockResolvedValue({
      used: true,
      serialNumber: 'SN-NEW',
      deviceId: 42,
    });

    renderWithProviders(
      <DeviceRegistrationWizard
        opened
        onClose={onClose}
        plantOptions={[]}
        onRegistered={onRegistered}
        onFinished={onFinished}
      />,
    );

    await advanceToWaiting(user);
    await vi.advanceTimersByTimeAsync(2000);

    await waitFor(() => {
      expect(within(getDialog()).getByRole('button', { name: 'Calibrate sensor' })).toBeInTheDocument();
    });

    await user.click(within(getDialog()).getByRole('button', { name: 'Calibrate sensor' }));

    expect(onClose).toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Calibration wizard' })).toBeInTheDocument();
    expect(onFinished).not.toHaveBeenCalled();
  });

  it('skips calibration and closes on completed step', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    fetchPairingTokenStatus.mockResolvedValue({
      used: true,
      serialNumber: 'SN-NEW',
      deviceId: 42,
    });

    renderWithProviders(
      <DeviceRegistrationWizard
        opened
        onClose={onClose}
        plantOptions={[]}
        onRegistered={onRegistered}
        onFinished={onFinished}
      />,
    );

    await advanceToWaiting(user);
    await vi.advanceTimersByTimeAsync(2000);

    await waitFor(() => {
      expect(within(getDialog()).getByRole('button', { name: 'Skip for now' })).toBeInTheDocument();
    });

    await user.click(within(getDialog()).getByRole('button', { name: 'Skip for now' }));

    expect(onClose).toHaveBeenCalled();
    expect(onFinished).toHaveBeenCalledTimes(1);
  });

  it('starts with the plant it was asked to choose, and lets the person pick another', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithProviders(
      <DeviceRegistrationWizard
        opened
        onClose={onClose}
        plantOptions={[{ value: '7', label: 'Monstera' }, { value: '8', label: 'Orchid' }]}
        onRegistered={onRegistered}
        initialPlantId={8}
      />,
    );

    expect(screen.getByPlaceholderText('Choose a plant')).toHaveValue('Orchid');
    await user.click(screen.getByPlaceholderText('Choose a plant'));
    await user.click(await screen.findByText('Monstera'));
    await user.click(within(getDialog()).getByRole('button', { name: 'Next' }));

    await waitFor(() => {
      expect(createPairingBundle).toHaveBeenCalledWith(7);
    });
  });

  it('disables calibrate button when device id is missing', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    fetchPairingTokenStatus.mockResolvedValue({
      used: true,
      serialNumber: 'SN-NEW',
      deviceId: undefined,
    });

    renderWithProviders(
      <DeviceRegistrationWizard
        opened
        onClose={onClose}
        plantOptions={[]}
        onRegistered={onRegistered}
      />,
    );

    await advanceToWaiting(user);
    await vi.advanceTimersByTimeAsync(2000);

    await waitFor(() => {
      expect(within(getDialog()).getByRole('button', { name: 'Calibrate sensor' })).toBeDisabled();
    });
  });

  it('closes nested calibration wizard', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    fetchPairingTokenStatus.mockResolvedValue({
      used: true,
      serialNumber: 'SN-NEW',
      deviceId: 42,
    });

    renderWithProviders(
      <DeviceRegistrationWizard
        opened
        onClose={onClose}
        plantOptions={[]}
        onRegistered={onRegistered}
        onCalibrated={onCalibrated}
        onFinished={onFinished}
      />,
    );

    await advanceToWaiting(user);
    await vi.advanceTimersByTimeAsync(2000);

    await waitFor(() => {
      expect(within(getDialog()).getByRole('button', { name: 'Calibrate sensor' })).toBeInTheDocument();
    });

    await user.click(within(getDialog()).getByRole('button', { name: 'Calibrate sensor' }));

    const calibrationDialog = screen.getByRole('dialog', { name: 'Calibration wizard' });
    expect(calibrationDialog).toBeInTheDocument();
    expect(onFinished).not.toHaveBeenCalled();

    // Calibrating tells the page so, without reporting the registration a second time.
    await user.click(within(calibrationDialog).getByRole('button', { name: 'Finish calibration' }));
    expect(onCalibrated).toHaveBeenCalledTimes(1);
    expect(onRegistered).toHaveBeenCalledTimes(1);

    await user.click(within(calibrationDialog).getByRole('button', { name: 'Close calibration' }));

    expect(screen.queryByRole('dialog', { name: 'Calibration wizard' })).not.toBeInTheDocument();
    expect(onFinished).toHaveBeenCalledTimes(1);
  });

  describe('when the page is closed or reloaded during setup', () => {
    const SAVED_PROGRESS_KEY = 'plantir.sensorSetupProgress.v2';

    function renderSignedInWizard() {
      return renderWithProviders(
        <WizardWhenSignedIn
          opened
          onClose={onClose}
          plantOptions={[{ value: '7', label: 'Monstera' }]}
          onRegistered={onRegistered}
          initialPlantId={7}
        />,
      );
    }

    function readSavedProgress() {
      return JSON.parse(localStorage.getItem(SAVED_PROGRESS_KEY) ?? 'null');
    }

    beforeEach(() => {
      mockSession(buildSession());
      localStorage.clear();
      createPairingBundle.mockResolvedValue({
        tokenId: 'token-1',
        bundle: 'setup-code',
        expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
      });
    });

    it('continues from the saved step with the same setup code', async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const { unmount: closePage } = renderSignedInWizard();
      await within(await screen.findByRole('dialog', { name: 'Set up a sensor' }))
        .findByRole('button', { name: 'Next' });
      await advanceToConnect(user);
      await waitFor(() => expect(readSavedProgress()).toMatchObject({ userId: 'user-1', step: 1, plantId: '7' }));
      closePage();

      renderSignedInWizard();

      const dialog = await screen.findByRole('dialog', { name: 'Set up a sensor' });
      expect(within(dialog).getByText('setup-code')).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: 'I pressed Save' })).toBeEnabled();
      expect(createPairingBundle).toHaveBeenCalledTimes(1);
    });

  });
});
