import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePlantHistory } from './usePlantHistory';

const fetchPlantHistory = vi.fn();

vi.mock('@/services/plantService', () => ({
  fetchPlantHistory: (...args: unknown[]) => fetchPlantHistory(...args),
}));

const readings = [{ value: 40, createdAt: '2026-07-06T10:00:00Z' }];
const batteryReadings = [{ value: 82, createdAt: '2026-07-06T10:00:00Z' }];
const history = { moisture: readings, battery: batteryReadings };

describe('usePlantHistory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('loads the history of the plant', async () => {
    fetchPlantHistory.mockResolvedValue(history);

    const { result } = renderHook(() => usePlantHistory(3, '2026-07-06T10:00:00Z'));

    expect(result.current.loadState).toBe('loading');
    await waitFor(() => expect(result.current.loadState).toBe('ready'));
    expect(result.current.moisturePoints).toEqual(readings);
    expect(result.current.batteryPoints).toEqual(batteryReadings);
    expect(result.current.loadedAt).toBeGreaterThan(0);
    expect(fetchPlantHistory).toHaveBeenCalledWith(3);
  });

  it('loads again when the plant gets a new reading', async () => {
    fetchPlantHistory.mockResolvedValue(history);
    const { result, rerender } = renderHook(({ latest }) => usePlantHistory(3, latest), {
      initialProps: { latest: '2026-07-06T10:00:00Z' },
    });
    await waitFor(() => expect(result.current.loadState).toBe('ready'));

    rerender({ latest: '2026-07-06T14:00:00Z' });

    await waitFor(() => expect(fetchPlantHistory).toHaveBeenCalledTimes(2));
  });

  it('says the load failed, and tries again on request', async () => {
    fetchPlantHistory.mockRejectedValueOnce(new Error('Down')).mockResolvedValue(history);
    const { result } = renderHook(() => usePlantHistory(3, null));
    await waitFor(() => expect(result.current.loadState).toBe('failed'));

    act(() => result.current.retry());

    expect(result.current.loadState).toBe('loading');
    await waitFor(() => expect(result.current.loadState).toBe('ready'));
    expect(result.current.moisturePoints).toEqual(readings);
  });

  it('keeps a history on screen when a later load fails', async () => {
    fetchPlantHistory.mockResolvedValueOnce(history).mockRejectedValue(new Error('Down'));
    const { result, rerender } = renderHook(({ latest }) => usePlantHistory(3, latest), {
      initialProps: { latest: 'first' },
    });
    await waitFor(() => expect(result.current.loadState).toBe('ready'));

    rerender({ latest: 'second' });

    await waitFor(() => expect(fetchPlantHistory).toHaveBeenCalledTimes(2));
    expect(result.current.loadState).toBe('ready');
    expect(result.current.moisturePoints).toEqual(readings);
  });
});
