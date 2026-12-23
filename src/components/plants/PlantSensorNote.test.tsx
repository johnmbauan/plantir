import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { buildPlant } from '@/test/builders/plant';
import { renderWithProviders, screen } from '@/test/render';
import type { PlantOverview } from '@/types';
import type { CalibrationDueReason } from '@/utils/device';
import PlantSensorNote from './PlantSensorNote';

const NOW = new Date('2026-12-21T12:00:00Z').getTime();
const hoursAgo = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();

function renderNote(changes: Partial<PlantOverview>, calibrationDueReason: CalibrationDueReason | null = null) {
  const plant = buildPlant({ id: 4, name: 'Limone', deviceId: 9, ...changes });
  const handlers = { onCalibrate: vi.fn(), onShowRestartHelp: vi.fn(), onRowClick: vi.fn() };
  renderWithProviders(
    <div onClick={handlers.onRowClick}>
      <PlantSensorNote
        plant={plant}
        calibrationDueReason={calibrationDueReason}
        onCalibrate={handlers.onCalibrate}
        onShowRestartHelp={handlers.onShowRestartHelp}
      />
    </div>,
  );
  return { plant, ...handlers };
}

describe('PlantSensorNote', () => {
  beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows nothing when the sensor works', () => {
    renderNote({ statuses: ['HEALTHY'] });

    expect(screen.queryByText(/./)).not.toBeInTheDocument();
  });

  it('shows nothing for a plant without a sensor, even if the calibration is unknown', () => {
    renderNote({ statuses: ['NO_SENSOR'], deviceId: null }, 'never');

    expect(screen.queryByText(/./)).not.toBeInTheDocument();
  });

  it('blames a low battery for a silent sensor, and explains how to wake it', async () => {
    const user = userEvent.setup();
    const { plant, onShowRestartHelp, onRowClick } = renderNote({
      statuses: ['OFFLINE', 'RECHARGE_NEEDED'],
      batteryPercent: 8,
      lastMeasuredAt: hoursAgo(26),
    });

    expect(
      screen.getByText('No reading for 1 day. Its battery was at 8%, so charge it, then press Restart on the sensor.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show me how: Limone' }));

    expect(onShowRestartHelp).toHaveBeenCalledWith(plant);
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it('points to the Wi-Fi when a silent sensor had battery left', () => {
    renderNote({ statuses: ['OFFLINE'], batteryPercent: 60, lastMeasuredAt: hoursAgo(9) });

    expect(
      screen.getByText('No reading for 9 hours. Press Restart on the sensor, and check that your Wi-Fi reaches it.'),
    ).toBeInTheDocument();
  });

  it('says when a sensor never sent a reading', () => {
    renderNote({ statuses: ['OFFLINE'], lastMeasuredAt: null });

    expect(
      screen.getByText('No reading yet. Press Restart on the sensor, and check that your Wi-Fi reaches it.'),
    ).toBeInTheDocument();
  });

  it('asks to charge a low battery before the sensor goes quiet, with nothing to press', () => {
    renderNote({ statuses: ['HEALTHY', 'RECHARGE_NEEDED'], batteryPercent: 7 }, 'never');

    expect(
      screen.getByText('The battery is at 7%. Charge it soon, or the sensor will stop sending readings.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('offers to calibrate a sensor that never was', async () => {
    const user = userEvent.setup();
    const { onCalibrate, onRowClick } = renderNote({ statuses: ['WATERING_NEEDED'] }, 'never');

    expect(
      screen.getByText('Its readings may be off until you calibrate the sensor. It takes about a minute and a glass of water.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Calibrate: Limone' }));

    expect(onCalibrate).toHaveBeenCalledWith(9);
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it('offers to calibrate again a sensor whose calibration is a year old', async () => {
    const user = userEvent.setup();
    const { onCalibrate } = renderNote({ statuses: ['HEALTHY'] }, 'expired');

    expect(
      screen.getByText(
        'The sensor was last calibrated more than a year ago, so its readings may no longer be accurate. Calibrating it again takes about a minute and a glass of water.',
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Calibrate: Limone' }));

    expect(onCalibrate).toHaveBeenCalledWith(9);
  });

  it('puts a silent sensor before a year-old calibration', () => {
    renderNote({ statuses: ['OFFLINE'], lastMeasuredAt: hoursAgo(9) }, 'expired');

    expect(screen.getByText(/No reading for 9 hours/)).toBeInTheDocument();
    expect(screen.queryByText(/more than a year ago/)).not.toBeInTheDocument();
  });
});
