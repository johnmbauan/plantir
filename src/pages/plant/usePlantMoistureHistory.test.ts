import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePlantMoistureHistory } from './usePlantMoistureHistory';

const fetchMoistureHistory = vi.fn();

vi.mock('@/services/plantService', () => ({
  fetchMoistureHistory: (...args: unknown[]) => fetchMoistureHistory(...args),
}));

const readings = [{ value: 40, createdAt: '2026-07-06T10:00:00Z' }];

describe('usePlantMoistureHistory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('loads the history of the plant', async () => {
    fetchMoistureHistory.mockResolvedValue(readings);

    const { result } = renderHook(() => usePlantMoistureHistory(3, '2026-07-06T10:00:00Z'));

    expect(result.current.loadState).toBe('loading');
    await waitFor(() => expect(result.current.loadState).toBe('ready'));
    expect(result.current.points).toEqual(readings);
    expect(result.current.loadedAt).toBeGreaterThan(0);
    expect(fetchMoistureHistory).toHaveBeenCalledWith(3);
  });

  it('loads again when the plant gets a new reading', async () => {
    fetchMoistureHistory.mockResolvedValue(readings);
    const { result, rerender } = renderHook(({ latest }) => usePlantMoistureHistory(3, latest), {
      initialProps: { latest: '2026-07-06T10:00:00Z' },
    });
    await waitFor(() => expect(result.current.loadState).toBe('ready'));

    rerender({ latest: '2026-07-06T14:00:00Z' });

    await waitFor(() => expect(fetchMoistureHistory).toHaveBeenCalledTimes(2));
  });

  it('says the load failed, and tries again on request', async () => {
    fetchMoistureHistory.mockRejectedValueOnce(new Error('Down')).mockResolvedValue(readings);
    const { result } = renderHook(() => usePlantMoistureHistory(3, null));
    await waitFor(() => expect(result.current.loadState).toBe('failed'));

    act(() => result.current.retry());

    expect(result.current.loadState).toBe('loading');
    await waitFor(() => expect(result.current.loadState).toBe('ready'));
    expect(result.current.points).toEqual(readings);
  });

  it('keeps a history on screen when a later load fails', async () => {
    fetchMoistureHistory.mockResolvedValueOnce(readings).mockRejectedValue(new Error('Down'));
    const { result, rerender } = renderHook(({ latest }) => usePlantMoistureHistory(3, latest), {
      initialProps: { latest: 'first' },
    });
    await waitFor(() => expect(result.current.loadState).toBe('ready'));

    rerender({ latest: 'second' });

    await waitFor(() => expect(fetchMoistureHistory).toHaveBeenCalledTimes(2));
    expect(result.current.loadState).toBe('ready');
    expect(result.current.points).toEqual(readings);
  });
});
