import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import { buildDevice, buildHumidityConfig } from '@/test/builders/device';
import { buildPlant } from '@/test/builders/plant';
import type { Device, PlantOverview } from '@/types';
import SensorsTable from './SensorsTable';

function renderTable(
  devices: Device[] = [buildDevice()],
  plants: PlantOverview[] = [buildPlant()],
  overrides: Partial<Parameters<typeof SensorsTable>[0]> = {},
) {
  const props = {
    devices,
    hasNoSensors: devices.length === 0,
    isLoading: false,
    plants,
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    onCalibrate: vi.fn(),
    onOpenPlant: vi.fn(),
    onSetUpSensor: vi.fn(),
    ...overrides,
  };
  renderWithProviders(<SensorsTable {...props} />);
  return props;
}

function getRowTexts() {
  return screen.getAllByRole('row').slice(1).map((row) => row.textContent);
}

describe('SensorsTable', () => {
  it('shows the battery and last reading that the plant of each sensor received', () => {
    renderTable(
      [buildDevice({ id: 3, plantId: 7, plantName: 'Limone' })],
      [buildPlant({ id: 7, name: 'Limone', deviceId: 3, statuses: ['OFFLINE'], batteryPercent: 8 })],
    );

    expect(screen.getByText('8%')).toBeInTheDocument();
    expect(screen.getByText('Offline')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Battery' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Last reading' })).toBeInTheDocument();
  });

  it('recommends calibrating a sensor that is not calibrated', () => {
    renderTable([buildDevice({ humidityConfig: buildHumidityConfig({ calibratedAt: null }) })]);

    expect(screen.getByText('Calibration recommended')).toBeInTheDocument();
  });

  it('does not recommend calibrating a calibrated sensor', () => {
    renderTable([buildDevice({ humidityConfig: buildHumidityConfig({ calibratedAt: '2026-06-01T00:00:00Z' }) })]);

    expect(screen.queryByText('Calibration recommended')).not.toBeInTheDocument();
  });

  it('shows the action buttons as icons without a label that expands', () => {
    renderTable([buildDevice({ humidityConfig: buildHumidityConfig({ calibratedAt: '2026-06-01T00:00:00Z' }) })]);

    const calibrate = screen.getByRole('button', { name: 'Calibrate sensor' });
    expect(calibrate).toHaveClass('filter-chip--healthy');
    expect(calibrate).toHaveClass('filter-chip--icon-only');
    expect(calibrate).not.toHaveClass('filter-chip--expand-label');

    const edit = screen.getByRole('button', { name: 'Edit sensor' });
    expect(edit).toHaveClass('filter-chip--edit');
    expect(edit).toHaveClass('filter-chip--icon-only');

    const remove = screen.getByRole('button', { name: 'Delete sensor' });
    expect(remove).toHaveClass('filter-chip--danger');
    expect(remove).toHaveClass('filter-chip--icon-only');
  });

  it('offers to set up the first sensor when there are none', async () => {
    const user = userEvent.setup();
    const { onSetUpSensor } = renderTable([]);

    expect(screen.getByText('No sensors yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Set up your first sensor' }));

    expect(onSetUpSensor).toHaveBeenCalledTimes(1);
  });

  it('says so when the search matches no sensor', () => {
    renderTable([], [buildPlant()], { hasNoSensors: false });

    expect(screen.getByText('No sensors match your search.')).toBeInTheDocument();
  });

  it('shows loading rows while the sensors load', () => {
    renderTable([], [], { isLoading: true });

    expect(screen.queryByText('No sensors yet')).not.toBeInTheDocument();
    expect(screen.getAllByRole('row').length).toBeGreaterThan(1);
  });

  it('sorts sensors by serial number, A to Z, at first', () => {
    renderTable([
      buildDevice({ id: 1, serialNumber: 'SN-M' }),
      buildDevice({ id: 2, serialNumber: 'SN-Z' }),
      buildDevice({ id: 3, serialNumber: 'SN-A' }),
    ]);

    expect(getRowTexts()[0]).toContain('SN-A');
    expect(getRowTexts()[1]).toContain('SN-M');
    expect(getRowTexts()[2]).toContain('SN-Z');
  });

  it('reverses the serial order when the Sensor header is clicked', async () => {
    const user = userEvent.setup();
    renderTable([
      buildDevice({ id: 1, serialNumber: 'SN-M' }),
      buildDevice({ id: 2, serialNumber: 'SN-Z' }),
      buildDevice({ id: 3, serialNumber: 'SN-A' }),
    ]);

    await user.click(screen.getByRole('button', { name: 'Sort by Sensor' }));

    expect(getRowTexts()[0]).toContain('SN-Z');
    expect(getRowTexts()[2]).toContain('SN-A');
  });

  it('sorts by interval when the Reads every header is clicked', async () => {
    const user = userEvent.setup();
    renderTable([
      buildDevice({ id: 1, serialNumber: 'SN-MID', humidityConfig: buildHumidityConfig({ sleepDurationSeconds: 14_400 }) }),
      buildDevice({ id: 2, serialNumber: 'SN-HIGH', humidityConfig: buildHumidityConfig({ sleepDurationSeconds: 28_800 }) }),
      buildDevice({ id: 3, serialNumber: 'SN-LOW', humidityConfig: buildHumidityConfig({ sleepDurationSeconds: 3_600 }) }),
    ]);

    await user.click(screen.getByRole('button', { name: 'Sort by Reads every' }));

    expect(getRowTexts()[0]).toContain('SN-LOW');
    expect(getRowTexts()[1]).toContain('SN-MID');
    expect(getRowTexts()[2]).toContain('SN-HIGH');
  });

  it('sorts by plant when the Plant header is clicked', async () => {
    const user = userEvent.setup();
    renderTable([
      buildDevice({ id: 1, serialNumber: 'SN-1', plantName: 'Mango' }),
      buildDevice({ id: 2, serialNumber: 'SN-2', plantName: 'Zebra' }),
      buildDevice({ id: 3, serialNumber: 'SN-3', plantName: 'Apple' }),
    ]);

    await user.click(screen.getByRole('button', { name: 'Sort by Plant' }));

    expect(getRowTexts()[0]).toContain('Apple');
    expect(getRowTexts()[1]).toContain('Mango');
    expect(getRowTexts()[2]).toContain('Zebra');
  });

  it('has no Type column', () => {
    renderTable();

    expect(screen.queryByRole('button', { name: 'Sort by Type' })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /^Type$/ })).not.toBeInTheDocument();
  });

  it('shows Unassigned and an em dash when the plant and interval are missing', () => {
    renderTable([buildDevice({ plantId: null, plantName: null, humidityConfig: null })]);

    expect(screen.getByText('Unassigned')).toBeInTheDocument();
    expect(screen.getAllByText('—')).toHaveLength(3);
  });

  it('passes the chosen sensor to each action', async () => {
    const user = userEvent.setup();
    const device = buildDevice({ id: 4 });
    const { onEdit, onDelete } = renderTable([device]);

    await user.click(screen.getByRole('button', { name: 'Edit sensor' }));
    await user.click(screen.getByRole('button', { name: 'Delete sensor' }));

    expect(onEdit).toHaveBeenCalledWith(device);
    expect(onDelete).toHaveBeenCalledWith(device);
  });
});
