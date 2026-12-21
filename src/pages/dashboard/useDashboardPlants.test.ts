import '@/test/mocks/supabase';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { notifications } from '@mantine/notifications';
import i18n from '@/i18n';
import { buildPlant } from '@/test/builders/plant';
import { supabaseMock } from '@/test/mocks/supabase';
import type { PlantSnooze } from '@/types';
import { useDashboardPlants } from './useDashboardPlants';

const fetchPlants = vi.fn();
const fetchRecentHumidityReadings = vi.fn();
const fetchRecentSnoozes = vi.fn();
const snoozeNotification = vi.fn();
const reportWatering = vi.fn();
const unsnoozeNotification = vi.fn();

vi.mock('@/services/plantService', () => ({
  fetchPlants: (...args: unknown[]) => fetchPlants(...args),
  fetchRecentHumidityReadings: (...args: unknown[]) => fetchRecentHumidityReadings(...args),
}));

vi.mock('@/services/notificationService', () => ({
  fetchRecentSnoozes: (...args: unknown[]) => fetchRecentSnoozes(...args),
  snoozeNotification: (...args: unknown[]) => snoozeNotification(...args),
  reportWatering: (...args: unknown[]) => reportWatering(...args),
  unsnoozeNotification: (...args: unknown[]) => unsnoozeNotification(...args),
}));

vi.mock('@mantine/notifications', () => ({
  notifications: { show: vi.fn() },
}));

type SubscribeCallback = (status: string) => void;

const insertHandlers = new Map<string, () => void>();
let subscribeCallback: SubscribeCallback | undefined;

function setupChannelMock() {
  insertHandlers.clear();
  subscribeCallback = undefined;

  vi.mocked(supabaseMock.channel).mockImplementation(() => {
    const chain = {
      on: vi.fn((_event: string, config: { table: string }, handler: () => void) => {
        insertHandlers.set(config.table, handler);
        return chain;
      }),
      subscribe: vi.fn((callback?: SubscribeCallback) => {
        subscribeCallback = callback;
        callback?.('SUBSCRIBED');
        return 'channel';
      }),
    };
    return chain;
  });
}

const plant = buildPlant({ id: 1, name: 'Basilico', sleepDurationSeconds: 4 * 3600 });
const snooze: PlantSnooze = {
  reason: 'later',
  snoozedAt: '2026-12-21T12:00:00Z',
  snoozedUntil: '2026-12-22T12:00:00Z',
};

async function renderLoadedHook() {
  const view = renderHook(() => useDashboardPlants());
  await waitFor(() => expect(view.result.current.loadState).toBe('ready'));
  return view;
}

describe('useDashboardPlants', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupChannelMock();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchPlants.mockResolvedValue([plant]);
    fetchRecentHumidityReadings.mockResolvedValue(new Map([[1, [{ value: 40, createdAt: '2026-12-21T10:00:00Z' }]]]));
    fetchRecentSnoozes.mockResolvedValue(new Map());
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('loading', () => {
    it('loads the plants, their readings and their paused reminders', async () => {
      fetchRecentSnoozes.mockResolvedValue(new Map([[1, snooze]]));

      const { result } = await renderLoadedHook();

      expect(result.current.plants).toEqual([plant]);
      expect(result.current.readingsByPlantId.get(1)).toHaveLength(1);
      expect(result.current.snoozesByPlantId.get(1)).toEqual(snooze);
      expect(result.current.loadedAt).toBeGreaterThan(0);
    });

    it('shows the plants without readings when only those cannot be loaded', async () => {
      fetchRecentHumidityReadings.mockRejectedValue(new Error('Unknown function'));

      const { result } = await renderLoadedHook();

      expect(result.current.plants).toEqual([plant]);
      expect(result.current.readingsByPlantId.size).toBe(0);
      expect(notifications.show).not.toHaveBeenCalled();
    });

    it('reports a failed load, and recovers with a refresh', async () => {
      fetchPlants.mockRejectedValueOnce(new Error('Network down'));

      const { result } = renderHook(() => useDashboardPlants());
      await waitFor(() => expect(result.current.loadState).toBe('failed'));
      expect(notifications.show).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Error', message: 'Network down' }),
      );

      await act(() => result.current.refresh());
      expect(result.current.loadState).toBe('ready');
      expect(result.current.plants).toEqual([plant]);
    });

    it('keeps the plants on screen when a refresh fails', async () => {
      const { result } = await renderLoadedHook();
      fetchPlants.mockRejectedValueOnce(new Error('Network down'));

      await act(() => result.current.refresh());

      expect(result.current.loadState).toBe('ready');
      expect(result.current.plants).toEqual([plant]);
      expect(result.current.refreshing).toBe(false);
    });

    it('remembers the moisture from before the last load', async () => {
      fetchPlants.mockResolvedValueOnce([{ ...plant, humidityPercent: 14 }]);
      const { result } = await renderLoadedHook();
      expect(result.current.previousMoistureByPlantId.size).toBe(0);

      fetchPlants.mockResolvedValueOnce([{ ...plant, humidityPercent: 70 }]);
      await act(() => result.current.refresh());

      expect(result.current.previousMoistureByPlantId.get(1)).toBe(14);
    });

    it('loads and subscribes once, even when the language changes', async () => {
      await renderLoadedHook();

      await act(async () => { await i18n.changeLanguage('it'); });
      await act(async () => { await i18n.changeLanguage('en'); });

      expect(fetchPlants).toHaveBeenCalledTimes(1);
      expect(supabaseMock.channel).toHaveBeenCalledTimes(1);
    });
  });

  describe('live updates', () => {
    it.each(['humidity_measurements', 'battery_measurements'])(
      'loads once more after new rows in %s that arrive together',
      async (table) => {
        await renderLoadedHook();
        vi.useFakeTimers();

        insertHandlers.get(table)?.();
        insertHandlers.get(table)?.();
        await act(() => vi.advanceTimersByTimeAsync(800));

        expect(fetchPlants).toHaveBeenCalledTimes(2);
      },
    );

    it('warns once when live updates do not work', async () => {
      await renderLoadedHook();

      subscribeCallback?.('CHANNEL_ERROR');
      subscribeCallback?.('CHANNEL_ERROR');

      expect(notifications.show).toHaveBeenCalledTimes(1);
      expect(notifications.show).toHaveBeenCalledWith(expect.objectContaining({ title: 'Realtime unavailable' }));
    });

    it('stops listening and waiting when the page closes', async () => {
      const { unmount } = await renderLoadedHook();
      vi.useFakeTimers();

      insertHandlers.get('humidity_measurements')?.();
      unmount();
      await vi.advanceTimersByTimeAsync(800);

      expect(supabaseMock.removeChannel).toHaveBeenCalledTimes(1);
      expect(fetchPlants).toHaveBeenCalledTimes(1);
    });
  });

  describe('looking after a plant', () => {
    it('saves a watering, with a pause of two reporting intervals', async () => {
      const watered: PlantSnooze = { ...snooze, reason: 'watered' };
      reportWatering.mockResolvedValue(watered);
      const { result } = await renderLoadedHook();

      await act(() => result.current.markAsWatered(plant));

      expect(reportWatering).toHaveBeenCalledWith(1, 8);
      expect(result.current.snoozesByPlantId.get(1)).toEqual(watered);
    });

    it('pauses a reminder', async () => {
      snoozeNotification.mockResolvedValue(snooze);
      const { result } = await renderLoadedHook();

      await act(() => result.current.remindLater(plant, 48));

      expect(snoozeNotification).toHaveBeenCalledWith(1, 48);
      expect(result.current.snoozesByPlantId.get(1)).toEqual(snooze);
    });

    it('undoes both', async () => {
      fetchRecentSnoozes.mockResolvedValue(new Map([[1, snooze]]));
      unsnoozeNotification.mockResolvedValue(undefined);
      const { result } = await renderLoadedHook();

      await act(() => result.current.undoReminderChange(plant));

      expect(unsnoozeNotification).toHaveBeenCalledWith(1);
      expect(result.current.snoozesByPlantId.has(1)).toBe(false);
    });

    it('says so and changes nothing when saving fails', async () => {
      reportWatering.mockRejectedValue(new Error('Not saved'));
      const { result } = await renderLoadedHook();

      await act(() => result.current.markAsWatered(plant));

      expect(notifications.show).toHaveBeenCalledWith(expect.objectContaining({ message: 'Not saved' }));
      expect(result.current.snoozesByPlantId.size).toBe(0);
    });
  });
});
