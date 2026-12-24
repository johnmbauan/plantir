import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildPlant } from '@/test/builders/plant';
import { usePlantReadOnOpening } from './usePlantReadOnOpening';

const fetchPlant = vi.fn();

vi.mock('@/services/plantService', () => ({
  fetchPlant: (...args: unknown[]) => fetchPlant(...args),
}));

const monstera = buildPlant({ id: 3, name: 'Monstera' });
const renamedMonstera = buildPlant({ id: 3, name: 'Monstera deliciosa' });

function renderReading(plantId: number | null, isOpen: boolean) {
  return renderHook((props: { plantId: number | null; isOpen: boolean }) => usePlantReadOnOpening(props.plantId, props.isOpen), {
    initialProps: { plantId, isOpen },
  });
}

describe('usePlantReadOnOpening', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('reads nothing while the dialog has never opened, or when there is no plant to edit', () => {
    expect(renderReading(3, false).result.current.loadState).toBe('idle');
    expect(renderReading(null, true).result.current.loadState).toBe('idle');
    expect(fetchPlant).not.toHaveBeenCalled();
  });

  it('reads the plant when the dialog opens', async () => {
    fetchPlant.mockResolvedValue(monstera);

    const { result } = renderReading(3, true);

    expect(result.current.loadState).toBe('loading');
    await waitFor(() => expect(result.current.loadState).toBe('ready'));
    expect(result.current.plant).toBe(monstera);
    expect(fetchPlant).toHaveBeenCalledWith(3);
  });

  it('keeps the plant while the dialog closes, and reads it again from scratch when the dialog opens again', async () => {
    fetchPlant.mockResolvedValueOnce(monstera).mockResolvedValueOnce(renamedMonstera);
    const { result, rerender } = renderReading(3, true);
    await waitFor(() => expect(result.current.plant).toBe(monstera));

    rerender({ plantId: 3, isOpen: false });
    expect(result.current.plant).toBe(monstera);
    expect(fetchPlant).toHaveBeenCalledTimes(1);

    rerender({ plantId: 3, isOpen: true });
    expect(result.current.loadState).toBe('loading');
    expect(result.current.plant).toBeNull();
    await waitFor(() => expect(result.current.plant).toBe(renamedMonstera));
    expect(fetchPlant).toHaveBeenCalledTimes(2);
  });

  it('gives no plant when it is no longer in the list', async () => {
    fetchPlant.mockResolvedValue(null);

    const { result } = renderReading(99, true);

    await waitFor(() => expect(result.current.loadState).toBe('ready'));
    expect(result.current.plant).toBeNull();
  });

  it('says the read failed, and reads again on request', async () => {
    fetchPlant.mockRejectedValueOnce(new Error('Down')).mockResolvedValue(monstera);
    const { result } = renderReading(3, true);
    await waitFor(() => expect(result.current.loadState).toBe('failed'));

    act(() => result.current.retry());

    expect(result.current.loadState).toBe('loading');
    await waitFor(() => expect(result.current.plant).toBe(monstera));
  });
});
