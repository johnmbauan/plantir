import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useExpeditionActions } from './useExpeditionActions';

const departExpedition = vi.fn();
const welcomeExpedition = vi.fn();
const cancelExpedition = vi.fn();
const refreshSanctuary = vi.fn();

vi.mock('@/services/expeditionService', () => ({
  departExpedition: (...args: unknown[]) => departExpedition(...args),
  welcomeExpedition: (...args: unknown[]) => welcomeExpedition(...args),
  cancelExpedition: (...args: unknown[]) => cancelExpedition(...args),
}));
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }));

import { notifications } from '@mantine/notifications';

describe('useExpeditionActions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    departExpedition.mockResolvedValue({ expeditionId: 'e1' });
    welcomeExpedition.mockResolvedValue({});
    cancelExpedition.mockResolvedValue(undefined);
    refreshSanctuary.mockResolvedValue(undefined);
  });

  it('sends a team, refreshes the Garden and says it succeeded', async () => {
    const { result } = renderHook(() => useExpeditionActions(refreshSanctuary));

    let succeeded = false;
    await act(async () => {
      succeeded = await result.current.startExpedition('first_outing', 'instant', ['hello_my_name_is']);
    });

    expect(departExpedition).toHaveBeenCalledWith('first_outing', 'instant', ['hello_my_name_is']);
    expect(refreshSanctuary).toHaveBeenCalledTimes(1);
    expect(succeeded).toBe(true);
    expect(result.current.isBusy).toBe(false);
  });

  it('welcomes a team home and calls one back', async () => {
    const { result } = renderHook(() => useExpeditionActions(refreshSanctuary));

    await act(async () => {
      await result.current.welcomeExpeditionHome('e1');
      await result.current.callExpeditionBack('e2');
    });

    expect(welcomeExpedition).toHaveBeenCalledWith('e1');
    expect(cancelExpedition).toHaveBeenCalledWith('e2');
    expect(refreshSanctuary).toHaveBeenCalledTimes(2);
  });

  it('is busy while an action runs', async () => {
    let finishCancelling!: () => void;
    cancelExpedition.mockReturnValue(new Promise<void>((resolve) => { finishCancelling = resolve; }));
    const { result } = renderHook(() => useExpeditionActions(refreshSanctuary));

    let cancelling!: Promise<boolean>;
    act(() => {
      cancelling = result.current.callExpeditionBack('e2');
    });
    expect(result.current.isBusy).toBe(true);

    await act(async () => {
      finishCancelling();
      await cancelling;
    });
    expect(result.current.isBusy).toBe(false);
  });

  it('shows an error toast, skips the refresh and says it failed', async () => {
    welcomeExpedition.mockRejectedValue(new Error('welcome failed'));
    const { result } = renderHook(() => useExpeditionActions(refreshSanctuary));

    let succeeded = true;
    await act(async () => {
      succeeded = await result.current.welcomeExpeditionHome('e1');
    });

    expect(succeeded).toBe(false);
    expect(refreshSanctuary).not.toHaveBeenCalled();
    expect(notifications.show).toHaveBeenCalledWith(expect.objectContaining({ color: 'red', message: 'welcome failed' }));
  });
});
