import '@/test/mocks/supabase';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { act } from '@testing-library/react';
import { renderWithProviders, screen, waitFor } from '@/test/render';
import { buildDevice, buildHumidityConfig } from '@/test/builders/device';
import { buildPlant } from '@/test/builders/plant';
import { useLocation } from 'react-router-dom';
import { buildSession } from '@/test/builders/session';
import { mockSession, resetSupabaseMocks } from '@/test/mocks/supabase';
import { useAuth } from '@/context/AuthContext';
import SensorsPage from './SensorsPage';

const mockNavigate = vi.fn();
const markOnboardingStepComplete = vi.fn();

vi.mock('@/services/onboardingService', () => ({
  markOnboardingStepComplete: (...args: unknown[]) => markOnboardingStepComplete(...args),
}));

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('@/services/deviceService', () => ({
  fetchDevices: vi.fn(),
}));

vi.mock('@/services/plantService', () => ({
  fetchPlants: vi.fn(),
}));

const DeviceFormModalMock = vi.fn<(props: unknown) => null>(() => null);
const DeviceDeleteModalMock = vi.fn<(props: unknown) => null>(() => null);
const DeviceRegistrationWizardMock = vi.fn<(props: unknown) => null>(() => null);
const DeviceCalibrationWizardMock = vi.fn<(props: unknown) => null>(() => null);

vi.mock('./DeviceFormModal', () => ({
  default: (props: unknown) => DeviceFormModalMock(props),
}));

vi.mock('./DeviceDeleteModal', () => ({
  default: (props: unknown) => DeviceDeleteModalMock(props),
}));

vi.mock('./DeviceRegistrationWizard', () => ({
  default: (props: unknown) => DeviceRegistrationWizardMock(props),
}));

vi.mock('@/components/sensors/DeviceCalibrationWizard', () => ({
  default: (props: unknown) => DeviceCalibrationWizardMock(props),
}));

vi.mock('@mantine/notifications', () => ({
  notifications: { show: vi.fn() },
}));

import { fetchDevices } from '@/services/deviceService';
import { fetchPlants } from '@/services/plantService';

function lastMockCall<T>(calls: unknown[][]): T {
  return calls[calls.length - 1]?.[0] as T;
}

/** Shows the query of the current address, so tests can see the parameters the page removes. */
function CurrentQuery() {
  return <p>Query: {useLocation().search || 'empty'}</p>;
}

/** Shows the page once the person is signed in, as the sign-in guard does in the app. */
function SensorsPageWhenSignedIn() {
  const { user } = useAuth();
  return user ? <SensorsPage /> : null;
}

/** Saves sensor setup that the signed-in test person left while waiting for the sensor. */
function saveUnfinishedSetup(userId: string) {
  localStorage.setItem('plantir.sensorSetupProgress.v2', JSON.stringify({
    userId,
    step: 2,
    plantId: null,
    pairing: { tokenId: 'token-1', bundle: 'setup-code', expiresAt: new Date(Date.now() + 600_000).toISOString() },
  }));
}

function lastWizardCallbacks() {
  return lastMockCall<{
    onRegistered: () => void;
    onCalibrated: () => void;
    onFinished: () => void;
    onClose: () => void;
    onUseSerialNumber: () => void;
    initialPlantId: number | null;
  }>(DeviceRegistrationWizardMock.mock.calls);
}

/** Chooses "I already have a serial number" in the setup wizard, which opens the manual form. */
async function openManualFormFromWizard() {
  await act(async () => lastWizardCallbacks().onUseSerialNumber());
}

function lastFormCallbacks() {
  return lastMockCall<{
    onSaved: () => void;
    onFinished: () => void;
    onOpenCalibration: (device: unknown) => void;
    onClose: () => void;
  }>(DeviceFormModalMock.mock.calls);
}

function lastCalibrationCallbacks() {
  return lastMockCall<{
    onClose: () => void;
  }>(DeviceCalibrationWizardMock.mock.calls);
}

describe('SensorsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetSupabaseMocks();
    mockNavigate.mockReset();
    markOnboardingStepComplete.mockReset();
    markOnboardingStepComplete.mockResolvedValue({ newlyCompleted: true, dismissed: false });
    localStorage.clear();
    vi.mocked(fetchDevices).mockResolvedValue([buildDevice()]);
    vi.mocked(fetchPlants).mockResolvedValue([buildPlant()]);
  });

  it('shows its title and the loaded sensors', async () => {
    renderWithProviders(<SensorsPage />);

    expect(screen.getByRole('heading', { name: 'Sensors' })).toBeInTheDocument();
    expect(screen.getByText(/its plant says what to do on the Plants page/)).toBeInTheDocument();
    expect(await screen.findByText('SN-001')).toBeInTheDocument();
    expect(screen.getByText('Monstera')).toBeInTheDocument();
  });

  it('shows the battery and last reading that the plant of each sensor received', async () => {
    vi.mocked(fetchDevices).mockResolvedValue([buildDevice({ id: 3, plantId: 7, plantName: 'Limone' })]);
    vi.mocked(fetchPlants).mockResolvedValue([
      buildPlant({ id: 7, name: 'Limone', deviceId: 3, statuses: ['OFFLINE'], batteryPercent: 8 }),
    ]);

    renderWithProviders(<SensorsPage />);

    expect(await screen.findByText('8%')).toBeInTheDocument();
    expect(screen.getByText('Offline')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Battery' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Last reading' })).toBeInTheDocument();
  });

  it('shows a calibration-recommended chip for uncalibrated devices', async () => {
    vi.mocked(fetchDevices).mockResolvedValue([
      buildDevice({
        humidityConfig: buildHumidityConfig({ calibratedAt: null }),
      }),
    ]);

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    expect(screen.getByText('Calibration recommended')).toBeInTheDocument();
  });

  it('does not show calibration-recommended chip for calibrated devices', async () => {
    vi.mocked(fetchDevices).mockResolvedValue([
      buildDevice({
        humidityConfig: buildHumidityConfig({ calibratedAt: '2026-06-01T00:00:00Z' }),
      }),
    ]);

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    expect(screen.queryByText('Calibration recommended')).not.toBeInTheDocument();
  });

  it('renders icon-only action chips without label expansion', async () => {
    vi.mocked(fetchDevices).mockResolvedValue([
      buildDevice({
        humidityConfig: buildHumidityConfig({ calibratedAt: '2026-06-01T00:00:00Z' }),
      }),
    ]);

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    const calibrate = screen.getByRole('button', { name: 'Calibrate sensor' });
    expect(calibrate).toHaveClass('filter-chip--healthy');
    expect(calibrate).toHaveClass('filter-chip--icon-only');
    expect(calibrate).not.toHaveClass('filter-chip--expand-label');
    expect(calibrate).not.toHaveClass('filter-chip--static');

    const edit = screen.getByRole('button', { name: 'Edit sensor' });
    expect(edit).toHaveClass('filter-chip--edit');
    expect(edit).toHaveClass('filter-chip--icon-only');
    expect(edit).not.toHaveClass('filter-chip--expand-label');
    expect(edit).not.toHaveClass('filter-chip--static');

    const remove = screen.getByRole('button', { name: 'Delete sensor' });
    expect(remove).toHaveClass('filter-chip--danger');
    expect(remove).toHaveClass('filter-chip--icon-only');
    expect(remove).not.toHaveClass('filter-chip--expand-label');
    expect(remove).not.toHaveClass('filter-chip--static');
  });

  it('shows empty state when there are no devices', async () => {
    vi.mocked(fetchDevices).mockResolvedValue([]);
    renderWithProviders(<SensorsPage />);

    expect(await screen.findByText('No sensors yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Set up your first sensor' })).toBeInTheDocument();
  });

  it('filters devices by search query', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchDevices).mockResolvedValue([
      buildDevice(),
      buildDevice({ id: 2, serialNumber: 'SN-002', plantName: 'Fern' }),
    ]);

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    await user.type(screen.getByPlaceholderText('Search by serial or plant…'), 'fern');

    expect(screen.queryByText('SN-001')).not.toBeInTheDocument();
    expect(screen.getByText('SN-002')).toBeInTheDocument();
  });

  it('sorts devices by serial ascending by default', async () => {
    vi.mocked(fetchDevices).mockResolvedValue([
      buildDevice({ id: 1, serialNumber: 'SN-M' }),
      buildDevice({ id: 2, serialNumber: 'SN-Z' }),
      buildDevice({ id: 3, serialNumber: 'SN-A' }),
    ]);

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-A');

    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('SN-A');
    expect(rows[2]).toHaveTextContent('SN-M');
    expect(rows[3]).toHaveTextContent('SN-Z');
  });

  it('toggles serial sort direction when the Sensor header is clicked', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchDevices).mockResolvedValue([
      buildDevice({ id: 1, serialNumber: 'SN-M' }),
      buildDevice({ id: 2, serialNumber: 'SN-Z' }),
      buildDevice({ id: 3, serialNumber: 'SN-A' }),
    ]);

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-A');

    await user.click(screen.getByRole('button', { name: 'Sort by Sensor' }));

    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('SN-Z');
    expect(rows[2]).toHaveTextContent('SN-M');
    expect(rows[3]).toHaveTextContent('SN-A');
  });

  it('sorts by interval when the Reads every header is clicked', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchDevices).mockResolvedValue([
      buildDevice({
        id: 1,
        serialNumber: 'SN-MID',
        humidityConfig: buildHumidityConfig({ sleepDurationSeconds: 14_400 }),
      }),
      buildDevice({
        id: 2,
        serialNumber: 'SN-HIGH',
        humidityConfig: buildHumidityConfig({ sleepDurationSeconds: 28_800 }),
      }),
      buildDevice({
        id: 3,
        serialNumber: 'SN-LOW',
        humidityConfig: buildHumidityConfig({ sleepDurationSeconds: 3_600 }),
      }),
    ]);

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-MID');

    await user.click(screen.getByRole('button', { name: 'Sort by Reads every' }));

    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('SN-LOW');
    expect(rows[2]).toHaveTextContent('SN-MID');
    expect(rows[3]).toHaveTextContent('SN-HIGH');
  });

  it('sorts by plant when the Plant header is clicked', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchDevices).mockResolvedValue([
      buildDevice({ id: 1, serialNumber: 'SN-1', plantName: 'Mango' }),
      buildDevice({ id: 2, serialNumber: 'SN-2', plantName: 'Zebra' }),
      buildDevice({ id: 3, serialNumber: 'SN-3', plantName: 'Apple' }),
    ]);

    renderWithProviders(<SensorsPage />);
    await screen.findByText('Mango');

    await user.click(screen.getByRole('button', { name: 'Sort by Plant' }));

    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('Apple');
    expect(rows[2]).toHaveTextContent('Mango');
    expect(rows[3]).toHaveTextContent('Zebra');
  });

  it('does not render a Type column', async () => {
    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    expect(screen.queryByRole('button', { name: 'Sort by Type' })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /^Type$/ })).not.toBeInTheDocument();
  });

  it('shows Unassigned and an em dash when plant and interval are missing', async () => {
    vi.mocked(fetchDevices).mockResolvedValue([
      buildDevice({
        plantId: null,
        plantName: null,
        humidityConfig: null,
      }),
    ]);

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    expect(screen.getByText('Unassigned')).toBeInTheDocument();
    expect(screen.getAllByText('—')).toHaveLength(3);
    expect(screen.getByText('Calibration recommended')).toBeInTheDocument();
  });

  it('clears the calibrating device when the calibration wizard closes', async () => {
    const user = userEvent.setup();
    const device = buildDevice({ id: 9 });
    vi.mocked(fetchDevices).mockResolvedValue([device]);

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    await user.click(screen.getByRole('button', { name: 'Calibrate sensor' }));

    expect(DeviceCalibrationWizardMock).toHaveBeenCalledWith(
      expect.objectContaining({ opened: true, deviceId: 9 }),
    );

    const openCall = DeviceCalibrationWizardMock.mock.calls[
      DeviceCalibrationWizardMock.mock.calls.length - 1
    ]?.[0] as {
      onClose: () => void;
    };
    openCall.onClose();

    await waitFor(() => {
      expect(DeviceCalibrationWizardMock).toHaveBeenLastCalledWith(
        expect.objectContaining({ opened: false, deviceId: null }),
      );
    });
  });

  it('shows no search results message when filter matches nothing', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchDevices).mockResolvedValue([buildDevice()]);

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    await user.type(screen.getByPlaceholderText('Search by serial or plant…'), 'nomatch');

    expect(screen.getByText('No sensors match your search.')).toBeInTheDocument();
  });

  it('shows error notification when loading fails', async () => {
    const { notifications } = await import('@mantine/notifications');
    vi.mocked(fetchDevices).mockRejectedValue(new Error('Load failed'));

    renderWithProviders(<SensorsPage />);

    await waitFor(() => {
      expect(notifications.show).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Error', message: 'Load failed' }),
      );
    });
  });

  it('opens edit modal when edit button is clicked', async () => {
    const user = userEvent.setup();
    const device = buildDevice();

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    await user.click(screen.getByRole('button', { name: 'Edit sensor' }));

    expect(DeviceFormModalMock).toHaveBeenCalledWith(
      expect.objectContaining({ opened: true, editingDevice: device }),
    );
  });

  it('opens delete modal when delete button is clicked', async () => {
    const user = userEvent.setup();
    const device = buildDevice();

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    await user.click(screen.getByRole('button', { name: 'Delete sensor' }));

    expect(DeviceDeleteModalMock).toHaveBeenCalledWith(
      expect.objectContaining({ opened: true, device }),
    );
  });

  it('opens calibration wizard when calibrate button is clicked', async () => {
    const user = userEvent.setup();
    const device = buildDevice();

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    await user.click(screen.getByRole('button', { name: 'Calibrate sensor' }));

    expect(DeviceCalibrationWizardMock).toHaveBeenCalledWith(
      expect.objectContaining({ opened: true, deviceId: device.id }),
    );
  });

  it('opens edit modal from deviceId URL param', async () => {
    const device = buildDevice({ id: 5 });

    vi.mocked(fetchDevices).mockResolvedValue([device]);

    renderWithProviders(<SensorsPage />, {
      route: '/?deviceId=5',
    });

    await waitFor(() => {
      expect(DeviceFormModalMock).toHaveBeenCalledWith(
        expect.objectContaining({ opened: true, editingDevice: device }),
      );
    });
  });

  it('has a search and one button to set up a sensor', async () => {
    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    expect(screen.getByRole('button', { name: 'Search sensors' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Set up a sensor' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add manually' })).not.toBeInTheDocument();
  });

  it('opens the form to add a sensor by its serial number from the setup wizard', async () => {
    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    await openManualFormFromWizard();

    expect(DeviceFormModalMock).toHaveBeenCalledWith(
      expect.objectContaining({ opened: true, editingDevice: null }),
    );
  });

  it('records the devices onboarding step when a device is added manually', async () => {

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    await openManualFormFromWizard();
    lastFormCallbacks().onSaved();

    expect(markOnboardingStepComplete).toHaveBeenCalledWith('devices');
  });

  it('does not record the devices onboarding step when an existing device is saved', async () => {
    const user = userEvent.setup();

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    await user.click(screen.getByRole('button', { name: 'Edit sensor' }));
    lastFormCallbacks().onSaved();

    expect(markOnboardingStepComplete).not.toHaveBeenCalled();
  });

  it('returns to the plants after finishing manual device creation during onboarding', async () => {

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    await openManualFormFromWizard();
    const { onSaved, onFinished } = lastFormCallbacks();
    onSaved();
    onFinished();

    await waitFor(() => {
      expect(markOnboardingStepComplete).toHaveBeenCalledWith('devices');
      expect(mockNavigate).toHaveBeenCalledWith('/plants');
    });
  });

  it('stays on Sensors after manual create when the devices step is already complete', async () => {
    markOnboardingStepComplete.mockResolvedValue({ newlyCompleted: false, dismissed: false });

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    await openManualFormFromWizard();
    const { onSaved, onFinished } = lastFormCallbacks();
    onSaved();
    onFinished();

    await waitFor(() => {
      expect(markOnboardingStepComplete).toHaveBeenCalledWith('devices');
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('returns to the plants after the first manual device even if onboarding was dismissed', async () => {
    markOnboardingStepComplete.mockResolvedValue({ newlyCompleted: true, dismissed: true });

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    await openManualFormFromWizard();
    const { onSaved, onFinished } = lastFormCallbacks();
    onSaved();
    onFinished();

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/plants');
    });
  });

  it('waits until calibration ends before returning after a first manual device', async () => {

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    await openManualFormFromWizard();
    const { onSaved, onOpenCalibration } = lastFormCallbacks();
    onSaved();
    onOpenCalibration(buildDevice({ id: 99 }));

    await waitFor(() => {
      expect(DeviceCalibrationWizardMock).toHaveBeenCalledWith(
        expect.objectContaining({ opened: true, deviceId: 99 }),
      );
    });
    expect(mockNavigate).not.toHaveBeenCalled();

    lastCalibrationCallbacks().onClose();

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/plants');
    });
  });


  it('opens registration wizard from header button', async () => {
    const user = userEvent.setup();

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    await user.click(screen.getByRole('button', { name: 'Set up a sensor' }));

    expect(DeviceRegistrationWizardMock).toHaveBeenCalledWith(
      expect.objectContaining({ opened: true }),
    );
  });

  it('passes plant assignment options to device modals', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchDevices).mockResolvedValue([
      buildDevice({ id: 10, plantId: 1, plantName: 'Monstera' }),
    ]);
    vi.mocked(fetchPlants).mockResolvedValue([
      buildPlant({ id: 1, name: 'Monstera', deviceId: 10 }),
      buildPlant({ id: 2, name: 'Ficus', deviceId: null }),
    ]);

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    expect(DeviceRegistrationWizardMock).toHaveBeenCalledWith(
      expect.objectContaining({
        plantOptions: [
          expect.objectContaining({ value: '1', label: 'Monstera', hasDevice: true }),
          expect.objectContaining({ value: '2', label: 'Ficus', hasDevice: false }),
        ],
      }),
    );

    await user.click(screen.getByRole('button', { name: 'Edit sensor' }));

    expect(DeviceFormModalMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        editingDevice: expect.objectContaining({ id: 10 }),
        plantOptions: [
          expect.objectContaining({ value: '1', label: 'Monstera', hasDevice: false }),
          expect.objectContaining({ value: '2', label: 'Ficus', hasDevice: false }),
        ],
      }),
    );
  });

  it('returns to the plants after completing the devices onboarding step', async () => {
    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    const { onRegistered, onFinished } = lastWizardCallbacks();
    onRegistered();
    onFinished();

    await waitFor(() => {
      expect(markOnboardingStepComplete).toHaveBeenCalledWith('devices');
      expect(mockNavigate).toHaveBeenCalledWith('/plants');
    });
  });

  it('stays on Sensors after registering a device when that step is already complete', async () => {
    markOnboardingStepComplete.mockResolvedValue({ newlyCompleted: false, dismissed: false });

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    const { onRegistered, onFinished } = lastWizardCallbacks();
    onRegistered();
    onFinished();

    await waitFor(() => {
      expect(markOnboardingStepComplete).toHaveBeenCalledWith('devices');
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('returns to the plants after the first device even if onboarding was dismissed', async () => {
    markOnboardingStepComplete.mockResolvedValue({ newlyCompleted: true, dismissed: true });

    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    const { onRegistered, onFinished } = lastWizardCallbacks();
    onRegistered();
    onFinished();

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/plants');
    });
  });

  it('returns to the plants after calibrating the first sensor in the setup guide', async () => {
    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');

    const { onRegistered, onCalibrated, onFinished } = lastWizardCallbacks();
    onRegistered();
    onCalibrated();
    onFinished();

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/plants'));
    expect(markOnboardingStepComplete).toHaveBeenCalledTimes(1);
    // Registering and calibrating both ask for fresh sensors, and the two requests share one load.
    await waitFor(() => expect(fetchDevices).toHaveBeenCalledTimes(2));
  });

  it('starts the setup guide with the plant named in the address, and forgets it on close', async () => {
    renderWithProviders(<><SensorsPage /><CurrentQuery /></>, { route: '/sensors?register=1&plantId=8' });

    await waitFor(() => {
      expect(DeviceRegistrationWizardMock).toHaveBeenCalledWith(expect.objectContaining({ opened: true, initialPlantId: 8 }));
    });
    await act(async () => lastWizardCallbacks().onClose());

    expect(screen.getByText('Query: empty')).toBeInTheDocument();
  });

  it('reopens sensor setup that the person left unfinished', async () => {
    mockSession(buildSession());
    saveUnfinishedSetup('user-1');

    renderWithProviders(<SensorsPageWhenSignedIn />);

    await waitFor(() => {
      expect(DeviceRegistrationWizardMock).toHaveBeenCalledWith(expect.objectContaining({ opened: true }));
    });
  });

  it('does not reopen sensor setup that another account left unfinished', async () => {
    mockSession(buildSession());
    saveUnfinishedSetup('someone-else');

    renderWithProviders(<SensorsPageWhenSignedIn />);

    expect(await screen.findByText('SN-001')).toBeInTheDocument();
    expect(DeviceRegistrationWizardMock).not.toHaveBeenCalledWith(expect.objectContaining({ opened: true }));
  });

  it('opens registration wizard from register=1 URL param', async () => {
    renderWithProviders(<SensorsPage />, {
      route: '/?register=1',
    });

    await waitFor(() => {
      expect(DeviceRegistrationWizardMock).toHaveBeenCalledWith(
        expect.objectContaining({ opened: true }),
      );
    });
  });

  it('renders the assigned plant image when available', async () => {
    vi.mocked(fetchDevices).mockResolvedValue([
      buildDevice({ plantId: 1, plantName: 'Monstera' }),
    ]);
    vi.mocked(fetchPlants).mockResolvedValue([
      buildPlant({ id: 1, name: 'Monstera', imageUrl: 'https://cdn/plant.jpg' }),
    ]);

    renderWithProviders(<SensorsPage />);
    await screen.findByText('Monstera');

    expect(screen.getByAltText('')).toHaveAttribute('src', 'https://cdn/plant.jpg');
  });

  it('shows the plant on the Plants page when its name is clicked', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchDevices).mockResolvedValue([
      buildDevice({ plantId: 7, plantName: 'Fern' }),
    ]);

    renderWithProviders(<SensorsPage />);
    await screen.findByText('Fern');

    await user.click(screen.getByRole('button', { name: 'Fern' }));

    expect(mockNavigate).toHaveBeenCalledWith('/plants/7');
  });

  it('loads the sensors again after one is deleted', async () => {
    renderWithProviders(<SensorsPage />);
    await screen.findByText('SN-001');
    expect(fetchDevices).toHaveBeenCalledTimes(1);

    const { onDeleted } = lastMockCall<{ onDeleted: () => void }>(DeviceDeleteModalMock.mock.calls);
    await act(async () => onDeleted());

    expect(fetchDevices).toHaveBeenCalledTimes(2);
    expect(await screen.findByText('SN-001')).toBeInTheDocument();
  });
});
