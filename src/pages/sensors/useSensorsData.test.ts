import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { buildDevice } from '@/test/builders/device';
import { buildPlant } from '@/test/builders/plant';
import { useSensorsData } from './useSensorsData';

vi.mock('@/services/deviceService', () => ({ fetchDevices: vi.fn() }));
vi.mock('@/services/plantService', () => ({ fetchPlants: vi.fn() }));
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }));

import { fetchDevices } from '@/services/deviceService';
import { fetchPlants } from '@/services/plantService';
import { notifications } from '@mantine/notifications';

describe('useSensorsData', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchDevices).mockResolvedValue([buildDevice({ id: 1 })]);
    vi.mocked(fetchPlants).mockResolvedValue([buildPlant({ id: 2 })]);
  });

  it('loads the sensors and the plants together', async () => {
    const { result } = renderHook(() => useSensorsData());

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.devices.map((device) => device.id)).toEqual([1]);
    expect(result.current.plants.map((plant) => plant.id)).toEqual([2]);
  });

  it('loads again when asked', async () => {
    const { result } = renderHook(() => useSensorsData());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    vi.mocked(fetchDevices).mockResolvedValue([buildDevice({ id: 1 }), buildDevice({ id: 5 })]);

    act(() => result.current.reload());

    await waitFor(() => expect(result.current.devices).toHaveLength(2));
  });

  it('shows an error toast and no sensors when loading fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(fetchDevices).mockRejectedValue(new Error('Network down'));
    const { result } = renderHook(() => useSensorsData());

    await waitFor(() => expect(notifications.show).toHaveBeenCalledWith(
      expect.objectContaining({ color: 'red', message: 'Network down' }),
    ));
    expect(result.current.devices).toEqual([]);
  });
});
