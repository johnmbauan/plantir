import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor } from '@/test/render';
import { buildPlant } from '@/test/builders/plant';
import PlantMoistureSection from './PlantMoistureSection';

const fetchMoistureHistory = vi.fn();
const recordClientEvent = vi.fn();
const showUnlockToasts = vi.fn();

vi.mock('@/services/plantService', () => ({
  fetchMoistureHistory: (...args: unknown[]) => fetchMoistureHistory(...args),
}));

vi.mock('@/services/achievementService', () => ({
  recordClientEvent: (...args: unknown[]) => recordClientEvent(...args),
  showUnlockToasts: (...args: unknown[]) => showUnlockToasts(...args),
}));

/** Readings with two waterings, on 1 July and on 9 July, the last of them six days before now. */
const readingsWithTwoWaterings = [
  { value: 10, createdAt: '2026-06-30T12:00:00Z' },
  { value: 70, createdAt: '2026-07-01T12:00:00Z' },
  { value: 12, createdAt: '2026-07-08T12:00:00Z' },
  { value: 72, createdAt: '2026-07-09T12:00:00Z' },
  { value: 40, createdAt: '2026-07-14T12:00:00Z' },
];

describe('PlantMoistureSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-07-15T12:00:00Z'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchMoistureHistory.mockResolvedValue(readingsWithTwoWaterings);
    recordClientEvent.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('draws the last 14 days and says how often the plant is watered', async () => {
    renderWithProviders(<PlantMoistureSection plant={buildPlant({ id: 3, threshold: 28 })} />);

    expect(await screen.findByRole('img')).toHaveAccessibleName(
      'Moisture over the last 14 days, on a scale from 0 to 100%. Now 40%. The plant needs water below 28%.',
    );
    expect(fetchMoistureHistory).toHaveBeenCalledWith(3);
    expect(screen.getByRole('radio', { name: '14 days' })).toBeChecked();
    expect(screen.getByText('Watered about every 8 days lately. Last watered 6d ago.')).toBeInTheDocument();
    expect(screen.getAllByText('Watered')).toHaveLength(1);
  });

  it('shows the moisture the plant sees in a tall pot, not the raw reading', async () => {
    renderWithProviders(<PlantMoistureSection plant={buildPlant({ potDepthClass: 'deep', threshold: 28 })} />);

    expect(await screen.findByRole('img')).toHaveAccessibleName(/Now 64%\./);
  });

  it('says so when no watering was seen', async () => {
    fetchMoistureHistory.mockResolvedValue([{ value: 40, createdAt: '2026-07-14T12:00:00Z' }]);

    renderWithProviders(<PlantMoistureSection plant={buildPlant()} />);

    expect(await screen.findByText('No watering seen in the last 90 days.')).toBeInTheDocument();
  });

  it('gives only the last watering when there was one', async () => {
    fetchMoistureHistory.mockResolvedValue(readingsWithTwoWaterings.slice(2));

    renderWithProviders(<PlantMoistureSection plant={buildPlant()} />);

    expect(await screen.findByText('Last watered 6d ago.')).toBeInTheDocument();
  });

  it('says the history could not be loaded, and loads it again on request', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    fetchMoistureHistory.mockRejectedValueOnce(new Error('Down'));
    renderWithProviders(<PlantMoistureSection plant={buildPlant()} />);

    expect(await screen.findByText('The moisture history could not be loaded.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('img')).toBeInTheDocument();
    expect(fetchMoistureHistory).toHaveBeenCalledTimes(2);
  });

  it('shows the readings of the days chosen, and counts a look at 30 days for the achievement', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    recordClientEvent.mockResolvedValue(['history_buff']);
    renderWithProviders(<PlantMoistureSection plant={buildPlant()} />);
    await screen.findByRole('img');

    await user.click(screen.getByRole('radio', { name: '7 days' }));
    expect(screen.getByRole('img')).toHaveAccessibleName(/last 7 days/);
    expect(recordClientEvent).not.toHaveBeenCalled();

    await user.click(screen.getByRole('radio', { name: '30 days' }));
    expect(screen.getByRole('img')).toHaveAccessibleName(/last 30 days/);
    expect(recordClientEvent).toHaveBeenCalledWith('viewed_30d_history');
    await waitFor(() => expect(showUnlockToasts).toHaveBeenCalledWith(['history_buff'], expect.any(Function)));
  });
});
