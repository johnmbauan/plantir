import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildPlant } from '@/test/builders/plant';
import { usePlantForEditing } from './usePlantForEditing';

const fetchPlants = vi.fn();

vi.mock('@/services/plantService', () => ({
  fetchPlants: (...args: unknown[]) => fetchPlants(...args),
}));

const monstera = buildPlant({ id: 3, name: 'Monstera' });

describe('usePlantForEditing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('loads the plant once', async () => {
    fetchPlants.mockResolvedValue([buildPlant({ id: 1 }), monstera]);

    const { result } = renderHook(() => usePlantForEditing(3));

    expect(result.current.loadState).toBe('loading');
    await waitFor(() => expect(result.current.loadState).toBe('ready'));
    expect(result.current.plant).toBe(monstera);
    expect(fetchPlants).toHaveBeenCalledTimes(1);
  });

  it('gives no plant when it is not in the list', async () => {
    fetchPlants.mockResolvedValue([monstera]);

    const { result } = renderHook(() => usePlantForEditing(99));

    await waitFor(() => expect(result.current.loadState).toBe('ready'));
    expect(result.current.plant).toBeNull();
  });

  it('says the load failed, and tries again on request', async () => {
    fetchPlants.mockRejectedValueOnce(new Error('Down')).mockResolvedValue([monstera]);
    const { result } = renderHook(() => usePlantForEditing(3));
    await waitFor(() => expect(result.current.loadState).toBe('failed'));

    act(() => result.current.retry());

    expect(result.current.loadState).toBe('loading');
    await waitFor(() => expect(result.current.plant).toBe(monstera));
  });
});
