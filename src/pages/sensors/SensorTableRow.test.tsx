import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { Table } from '@mantine/core';
import { renderWithProviders, screen } from '@/test/render';
import { buildDevice, buildHumidityConfig } from '@/test/builders/device';
import { buildPlant } from '@/test/builders/plant';
import type { Device, PlantOverview } from '@/types';
import SensorTableRow from './SensorTableRow';

const HOUR = 60 * 60 * 1000;

function renderRow(device: Device, plant: PlantOverview | null) {
  const handlers = { onEdit: vi.fn(), onDelete: vi.fn(), onCalibrate: vi.fn(), onOpenPlant: vi.fn() };
  renderWithProviders(
    <Table>
      <Table.Tbody>
        <SensorTableRow device={device} plant={plant} {...handlers} />
      </Table.Tbody>
    </Table>,
  );
  return handlers;
}

describe('SensorTableRow', () => {
  it('shows the plant of the sensor, its battery, its last reading and how often it reads', () => {
    const device = buildDevice({ serialNumber: 'PLT-001', plantId: 10, plantName: 'Basilico' });
    const plant = buildPlant({
      id: 10,
      name: 'Basilico',
      batteryPercent: 62,
      lastMeasuredAt: new Date(Date.now() - 2 * HOUR).toISOString(),
    });

    renderRow(device, plant);

    expect(screen.getByText('PLT-001')).toBeInTheDocument();
    expect(screen.getByText('Basilico')).toBeInTheDocument();
    expect(screen.getByText('62%')).toHaveStyle({ color: 'var(--ink-quiet)' });
    expect(screen.getByText('2h ago')).toBeInTheDocument();
    expect(screen.queryByText('Offline')).not.toBeInTheDocument();
    expect(screen.queryByText('Calibration recommended')).not.toBeInTheDocument();
  });

  it('marks a silent sensor and a nearly empty battery', () => {
    const plant = buildPlant({
      id: 10,
      statuses: ['OFFLINE', 'RECHARGE_NEEDED'],
      batteryPercent: 8,
      lastMeasuredAt: new Date(Date.now() - 30 * HOUR).toISOString(),
    });

    renderRow(buildDevice({ plantId: 10 }), plant);

    expect(screen.getByText('Offline')).toBeInTheDocument();
    expect(screen.getByText('8%')).toHaveStyle({ color: 'var(--danger-700)' });
    expect(screen.getByText('1d ago')).toBeInTheDocument();
  });

  it('says when a sensor has no plant and nothing is known about it yet', () => {
    renderRow(buildDevice({ plantId: null, plantName: null, humidityConfig: null }), null);

    expect(screen.getByText('Unassigned')).toBeInTheDocument();
    expect(screen.getAllByText('—')).toHaveLength(3);
  });

  it('recommends calibrating a sensor that was never calibrated', () => {
    renderRow(buildDevice({ humidityConfig: buildHumidityConfig({ calibratedAt: null }) }), null);

    expect(screen.getByText('Calibration recommended')).toBeInTheDocument();
  });

  it('recommends calibrating again a sensor whose calibration is a year old', () => {
    const calibratedAt = new Date(Date.now() - 400 * 24 * HOUR).toISOString();
    renderRow(buildDevice({ humidityConfig: buildHumidityConfig({ calibratedAt }) }), null);

    expect(screen.getByText('Calibration recommended')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Calibrate sensor' })).toHaveClass('filter-chip--calibration');
  });

  it('opens the plant, and calibrates, edits or deletes the sensor', async () => {
    const user = userEvent.setup();
    const device = buildDevice({ id: 4, plantId: 10, plantName: 'Basilico' });

    const { onEdit, onDelete, onCalibrate, onOpenPlant } = renderRow(device, buildPlant({ id: 10 }));

    await user.click(screen.getByText('Basilico'));
    await user.click(screen.getByRole('button', { name: 'Calibrate sensor' }));
    await user.click(screen.getByRole('button', { name: 'Edit sensor' }));
    await user.click(screen.getByRole('button', { name: 'Delete sensor' }));

    expect(onOpenPlant).toHaveBeenCalledWith(10);
    expect(onCalibrate).toHaveBeenCalledWith(device);
    expect(onEdit).toHaveBeenCalledWith(device);
    expect(onDelete).toHaveBeenCalledWith(device);
  });
});
