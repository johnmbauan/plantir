import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildPlant } from '@/test/builders/plant';
import { usePlantForEditing } from './usePlantForEditing';

const fetchPlant = vi.fn();

vi.mock('@/services/plantService', () => ({
  fetchPlant: (...args: unknown[]) => fetchPlant(...args),
}));

const monstera = buildPlant({ id: 3, name: 'Monstera' });

describe('usePlantForEditing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('loads the plant once', async () => {
    fetchPlant.mockResolvedValue(monstera);

    const { result } = renderHook(() => usePlantForEditing(3));

    expect(result.current.loadState).toBe('loading');
    await waitFor(() => expect(result.current.loadState).toBe('ready'));
    expect(result.current.plant).toBe(monstera);
    expect(fetchPlant).toHaveBeenCalledTimes(1);
    expect(fetchPlant).toHaveBeenCalledWith(3);
  });

  it('gives no plant when it is not in the list', async () => {
    fetchPlant.mockResolvedValue(null);

    const { result } = renderHook(() => usePlantForEditing(99));

    await waitFor(() => expect(result.current.loadState).toBe('ready'));
    expect(result.current.plant).toBeNull();
  });

  it('says the load failed, and tries again on request', async () => {
    fetchPlant.mockRejectedValueOnce(new Error('Down')).mockResolvedValue(monstera);
    const { result } = renderHook(() => usePlantForEditing(3));
    await waitFor(() => expect(result.current.loadState).toBe('failed'));

    act(() => result.current.retry());

    expect(result.current.loadState).toBe('loading');
    await waitFor(() => expect(result.current.plant).toBe(monstera));
  });
});
