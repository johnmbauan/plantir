import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import { buildPlant } from '@/test/builders/plant';
import PlantSensorSection from './PlantSensorSection';

describe('PlantSensorSection', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-07-06T09:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('describes the sensor, and lets the person calibrate or edit it', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onCalibrateSensor = vi.fn();
    const plant = buildPlant({
      name: 'Basilico',
      deviceId: 12,
      serialNumber: 'PLT-001A7F',
      batteryPercent: 62,
      sleepDurationSeconds: 4 * 3600,
    });
    renderWithProviders(<PlantSensorSection plant={plant} onCalibrateSensor={onCalibrateSensor} />);

    expect(screen.getByRole('heading', { name: 'Sensor' })).toBeInTheDocument();
    expect(screen.getByText('PLT-001A7F')).toBeInTheDocument();
    expect(screen.getByText('Battery 62%. Reads every 4 hours. Last reading 1h ago.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Edit sensor' })).toHaveAttribute('href', '/sensors?deviceId=12');

    await user.click(screen.getByRole('button', { name: 'Calibrate the sensor of Basilico' }));
    expect(onCalibrateSensor).toHaveBeenCalledWith(12);
  });

  it('leaves out what the sensor has not told yet', () => {
    const plant = buildPlant({ batteryPercent: null, sleepDurationSeconds: null, lastMeasuredAt: null });

    renderWithProviders(<PlantSensorSection plant={plant} onCalibrateSensor={vi.fn()} />);

    expect(screen.getByText('No reading yet.')).toBeInTheDocument();
  });

  it('offers to set up a sensor for a plant that has none', () => {
    const plant = buildPlant({ id: 8, deviceId: null, serialNumber: null });

    renderWithProviders(<PlantSensorSection plant={plant} onCalibrateSensor={vi.fn()} />);

    expect(screen.getByText('No sensor yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Set up a sensor' })).toHaveAttribute('href', '/sensors?register=1&plantId=8');
    expect(screen.queryByRole('button', { name: /Calibrate/ })).not.toBeInTheDocument();
  });
});
