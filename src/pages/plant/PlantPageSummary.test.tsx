import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import { buildPlant, buildSpeciesSummary } from '@/test/builders/plant';
import type { PlantOverview } from '@/types';
import type { CalibrationDueReason } from '@/utils/device';
import type { WateringReport } from '@/utils/wateringReport';
import PlantPageSummary from './PlantPageSummary';

const basil = buildSpeciesSummary({
  id: 1,
  sourceSpeciesId: 'ocimum_basilicum',
  scientificName: 'Ocimum basilicum',
  displayName: 'basil',
  minSoilMoisture: 20,
  maxSoilMoisture: 60,
});

/** Renders the summary of a plant and returns the handlers, so tests can check the calls. */
function renderSummary(
  changes: Partial<PlantOverview> = {},
  {
    wateringReport = null,
    calibrationDueReason = null,
  }: { wateringReport?: WateringReport | null; calibrationDueReason?: CalibrationDueReason | null } = {},
) {
  const plant = buildPlant({ id: 4, name: 'Basilico', ...changes });
  const handlers = {
    onEdit: vi.fn(),
    onMarkAsWatered: vi.fn().mockResolvedValue(undefined),
    onUndoWatering: vi.fn().mockResolvedValue(undefined),
    onCalibrateSensor: vi.fn(),
    onShowRestartHelp: vi.fn(),
  };
  renderWithProviders(
    <PlantPageSummary
      plant={plant}
      wateringReport={wateringReport}
      calibrationDueReason={calibrationDueReason}
      {...handlers}
    />,
  );
  return { plant, ...handlers };
}

describe('PlantPageSummary', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-07-06T09:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('names the plant and its species, and opens the dialog that edits it', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { onEdit } = renderSummary({ species: basil, isOutdoor: true });

    expect(screen.getByRole('heading', { level: 1, name: /^Basilico\s*Outdoor plant$/ })).toBeInTheDocument();
    expect(screen.getByText('Basil, kept outdoors')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{ species: basil }, 'Basil'],
    [{ isOutdoor: true }, 'Kept outdoors'],
  ])('names what it knows about the plant', (changes, subtitle) => {
    renderSummary(changes);

    expect(screen.getByText(subtitle)).toBeInTheDocument();
  });

  it('compares the moisture with the line under which the plant needs water', () => {
    renderSummary({ humidityPercent: 17, minHumidityThreshold: 28, statuses: ['WATERING_NEEDED'] });

    expect(screen.getByText(/, under its 28% line\. Last reading 1h ago\./)).toBeInTheDocument();
    expect(screen.getByText('17%', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByText('Needs water')).toBeInTheDocument();
    expect(screen.getByText('min 28%')).toBeInTheDocument();
  });

  it('says when the moisture is above the line, or when the plant has no line', () => {
    renderSummary({ humidityPercent: 40, minHumidityThreshold: 28 });
    expect(screen.getByText(/, above its 28% line\./)).toBeInTheDocument();
  });

  it('gives only the moisture when the plant has no line', () => {
    renderSummary({ humidityPercent: 40, minHumidityThreshold: null, lastMeasuredAt: null });

    expect(screen.getByText((_, element) => element?.tagName === 'P' && element.textContent === '40%.')).toBeInTheDocument();
  });

  it('says when the sensor has not read the soil yet', () => {
    renderSummary({ humidityPercent: null });

    expect(screen.getByText('No reading yet.')).toBeInTheDocument();
  });

  it('says nothing about moisture for a plant without a sensor', () => {
    renderSummary({ deviceId: null, humidityPercent: null, statuses: ['NO_SENSOR'] });

    expect(screen.queryByText('No reading yet.')).not.toBeInTheDocument();
    expect(screen.queryByText(/min /)).not.toBeInTheDocument();
  });

  it('reports a watering, and says what that does', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { plant, onMarkAsWatered } = renderSummary({ humidityPercent: 17, minHumidityThreshold: 28, statuses: ['WATERING_NEEDED'] });

    const button = screen.getByRole('button', { name: 'I watered it: Basilico' });
    expect(button).toHaveAccessibleDescription("Pauses the reminder until the sensor's next reading.");
    await user.click(button);

    expect(onMarkAsWatered).toHaveBeenCalledWith(plant);
  });

  it('takes back a reported watering', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { onUndoWatering } = renderSummary(
      { humidityPercent: 17, minHumidityThreshold: 28, statuses: ['WATERING_NEEDED'] },
      { wateringReport: 'waiting' },
    );

    await user.click(screen.getByRole('button', { name: 'Undo: Basilico' }));

    expect(onUndoWatering).toHaveBeenCalledWith(4);
  });

  it('asks to calibrate a sensor that never was', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { onCalibrateSensor } = renderSummary({ deviceId: 12 }, { calibrationDueReason: 'never' });

    await user.click(screen.getByRole('button', { name: 'Calibrate: Basilico' }));

    expect(onCalibrateSensor).toHaveBeenCalledWith(12);
  });

  it('shows how to wake up a sensor that went quiet', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { plant, onShowRestartHelp } = renderSummary({ statuses: ['OFFLINE'] });

    await user.click(screen.getByRole('button', { name: 'Show me how: Basilico' }));

    expect(onShowRestartHelp).toHaveBeenCalledWith(plant);
  });
});
