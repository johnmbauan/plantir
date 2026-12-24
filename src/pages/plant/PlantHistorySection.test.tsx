import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor } from '@/test/render';
import { buildPlant } from '@/test/builders/plant';
import PlantHistorySection from './PlantHistorySection';

const fetchPlantHistory = vi.fn();
const recordClientEventAndToastUnlocks = vi.fn();

vi.mock('@/services/plantService', () => ({
  PLANT_HISTORY_DAYS: 90,
  fetchPlantHistory: (...args: unknown[]) => fetchPlantHistory(...args),
}));

vi.mock('@/services/achievementService', () => ({
  recordClientEventAndToastUnlocks: (...args: unknown[]) => recordClientEventAndToastUnlocks(...args),
}));

/** Readings with two waterings, on 1 July and on 9 July, the last of them six days before now. */
const readingsWithTwoWaterings = [
  { value: 10, createdAt: '2026-06-30T12:00:00Z' },
  { value: 70, createdAt: '2026-07-01T12:00:00Z' },
  { value: 12, createdAt: '2026-07-08T12:00:00Z' },
  { value: 72, createdAt: '2026-07-09T12:00:00Z' },
  { value: 40, createdAt: '2026-07-14T12:00:00Z' },
];

/** Battery readings that slowly drop from 70% to 62% over the last two weeks. */
const batteryReadings = [
  { value: 70, createdAt: '2026-07-02T12:00:00Z' },
  { value: 66, createdAt: '2026-07-08T12:00:00Z' },
  { value: 62, createdAt: '2026-07-14T12:00:00Z' },
];

const MOISTURE_CHART = { name: /^Moisture over/ };
const BATTERY_CHART = { name: /^Sensor battery over/ };

describe('PlantHistorySection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-07-15T12:00:00Z'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchPlantHistory.mockResolvedValue({ moisture: readingsWithTwoWaterings, battery: batteryReadings });
    recordClientEventAndToastUnlocks.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('draws the last 14 days and says how often the plant is watered', async () => {
    renderWithProviders(<PlantHistorySection plant={buildPlant({ id: 3, minHumidityThreshold: 28 })} />);

    expect(await screen.findByRole('img', MOISTURE_CHART)).toHaveAccessibleName(
      'Moisture over the last 14 days, on a scale from 0 to 100%. Now 40%. The plant needs water below 28%.',
    );
    expect(fetchPlantHistory).toHaveBeenCalledWith(3);
    expect(screen.getByRole('radio', { name: '14 days' })).toBeChecked();
    expect(screen.getByText('Watered about every 8 days lately. Last watered 6d ago.')).toBeInTheDocument();
    expect(screen.getAllByText('Watered')).toHaveLength(1);
  });

  it('shows the moisture the plant sees in a tall pot, not the raw reading', async () => {
    renderWithProviders(<PlantHistorySection plant={buildPlant({ potDepthClass: 'deep', minHumidityThreshold: 28 })} />);

    expect(await screen.findByRole('img', MOISTURE_CHART)).toHaveAccessibleName(/Now 64%\./);
  });

  it('says so when no watering was seen', async () => {
    fetchPlantHistory.mockResolvedValue({ moisture: [{ value: 40, createdAt: '2026-07-14T12:00:00Z' }], battery: [] });

    renderWithProviders(<PlantHistorySection plant={buildPlant()} />);

    expect(await screen.findByText('No watering seen in the last 90 days.')).toBeInTheDocument();
  });

  it('gives only the last watering when there was one', async () => {
    fetchPlantHistory.mockResolvedValue({ moisture: readingsWithTwoWaterings.slice(2), battery: [] });

    renderWithProviders(<PlantHistorySection plant={buildPlant()} />);

    expect(await screen.findByText('Last watered 6d ago.')).toBeInTheDocument();
  });

  it('says the history could not be loaded, and loads it again on request', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    fetchPlantHistory.mockRejectedValueOnce(new Error('Down'));
    renderWithProviders(<PlantHistorySection plant={buildPlant()} />);

    expect(await screen.findByText('The moisture and battery history could not be loaded.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('img', MOISTURE_CHART)).toBeInTheDocument();
    expect(fetchPlantHistory).toHaveBeenCalledTimes(2);
  });

  it('shows the readings of the days chosen, and counts a look at 30 days for the achievement', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithProviders(<PlantHistorySection plant={buildPlant()} />);
    await screen.findByRole('img', MOISTURE_CHART);

    await user.click(screen.getByRole('radio', { name: '7 days' }));
    expect(screen.getByRole('img', MOISTURE_CHART)).toHaveAccessibleName(/last 7 days/);
    expect(screen.getByRole('img', BATTERY_CHART)).toHaveAccessibleName(/last 7 days/);
    expect(recordClientEventAndToastUnlocks).not.toHaveBeenCalled();

    await user.click(screen.getByRole('radio', { name: '30 days' }));
    expect(screen.getByRole('img', MOISTURE_CHART)).toHaveAccessibleName(/last 30 days/);
    expect(recordClientEventAndToastUnlocks).toHaveBeenCalledWith('viewed_30d_history');
  });

  it('draws the sensor battery over the same days, with the line to charge under', async () => {
    renderWithProviders(<PlantHistorySection plant={buildPlant()} />);

    expect(await screen.findByRole('img', BATTERY_CHART)).toHaveAccessibleName(
      'Sensor battery over the last 14 days, on a scale from 0 to 100%. Now 62%. The sensor needs charging below 10%.',
    );
    expect(screen.getByRole('heading', { name: 'Battery' })).toBeInTheDocument();
    expect(screen.getByText('Charge below 10%')).toBeInTheDocument();
    expect(screen.getByText('62% now')).toBeInTheDocument();
  });

  it('says so when the sensor sent no battery reading in the days shown', async () => {
    fetchPlantHistory.mockResolvedValue({ moisture: readingsWithTwoWaterings, battery: [] });

    renderWithProviders(<PlantHistorySection plant={buildPlant()} />);

    expect(await screen.findByRole('img', MOISTURE_CHART)).toBeInTheDocument();
    expect(screen.queryByRole('img', BATTERY_CHART)).not.toBeInTheDocument();
    expect(screen.getByText('No readings in these days.')).toBeInTheDocument();
  });
});
