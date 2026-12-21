import '@/test/mocks/supabase';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { resetSupabaseMocks, supabaseMock } from '@/test/mocks/supabase';
import { buildSession } from '@/test/builders/session';
import { WATERING_COLOR } from '@/constants/plantStatus';
import type { AppNotification } from '@/services/notificationService';

const mockFetchUnreadNotifications = vi.fn();
const mockAutoResolveNotifications = vi.fn();

vi.mock('@/services/notificationService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/notificationService')>();
  return {
    ...actual,
    fetchUnreadNotifications: (...args: unknown[]) => mockFetchUnreadNotifications(...args),
    autoResolveNotifications: (...args: unknown[]) => mockAutoResolveNotifications(...args),
  };
});

const mockUseAuth = vi.fn();

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

const mockNotificationsShow = vi.fn();

vi.mock('@mantine/notifications', () => ({
  notifications: { show: (...args: unknown[]) => mockNotificationsShow(...args) },
}));

import { useNotifications } from './useNotifications';

const wateringNotification: AppNotification = {
  id: 'n-1',
  type: 'watering',
  title: 'Water Monstera',
  body: 'Humidity is low',
  payload: { plantId: 1, plantName: 'Monstera', humidity: 10, imageUrl: null },
  created_at: '2026-07-06T08:00:00Z',
};

type BroadcastHandler = (message: { payload: AppNotification }) => void
type SubscribeCallback = (status: string) => void

let broadcastHandler: BroadcastHandler | undefined;
let subscribeCallback: SubscribeCallback | undefined;

function setupChannelMock() {
  broadcastHandler = undefined;
  subscribeCallback = undefined;

  vi.mocked(supabaseMock.channel).mockImplementation(() => {
    const chain = {
      on: vi.fn((event: string, _config: unknown, handler: BroadcastHandler) => {
        if (event === 'broadcast') broadcastHandler = handler;
        return chain;
      }),
      subscribe: vi.fn((cb?: SubscribeCallback) => {
        subscribeCallback = cb;
        cb?.('SUBSCRIBED');
        return 'channel';
      }),
    };
    return chain;
  });
}

describe('useNotifications', () => {
  beforeEach(() => {
    resetSupabaseMocks();
    setupChannelMock();
    mockFetchUnreadNotifications.mockReset();
    mockAutoResolveNotifications.mockReset();
    mockUseAuth.mockReset();
    mockNotificationsShow.mockReset();
    mockAutoResolveNotifications.mockImplementation((items: AppNotification[]) =>
      Promise.resolve(items),
    );
  });

  it('clears items when there is no session', async () => {
    mockUseAuth.mockReturnValue({ session: null, loading: false });

    const { result } = renderHook(() => useNotifications());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.items).toEqual([]);
    expect(result.current.unreadCount).toBe(0);
    expect(mockFetchUnreadNotifications).not.toHaveBeenCalled();
  });

  it('loads unread notifications when session is present', async () => {
    mockUseAuth.mockReturnValue({ session: buildSession(), loading: false });
    mockFetchUnreadNotifications.mockResolvedValue([wateringNotification]);

    const { result } = renderHook(() => useNotifications());

    await waitFor(() => expect(result.current.items).toEqual([wateringNotification]));
    expect(result.current.loading).toBe(false);
    expect(result.current.unreadCount).toBe(1);
    expect(result.current.realtimeAvailable).toBe(true);
    expect(mockFetchUnreadNotifications).toHaveBeenCalledTimes(1);
  });

  it('reloads unread notifications when the inbox changes locally', async () => {
    mockUseAuth.mockReturnValue({ session: buildSession(), loading: false });
    mockFetchUnreadNotifications.mockResolvedValue([]);

    renderHook(() => useNotifications());
    await waitFor(() => expect(mockFetchUnreadNotifications).toHaveBeenCalledTimes(1));

    window.dispatchEvent(new Event('plantir-notifications-changed'));

    await waitFor(() => expect(mockFetchUnreadNotifications).toHaveBeenCalledTimes(2));
  });

  it('does not re-fetch unread notifications when only the access token changes', async () => {
    const session = buildSession();
    mockUseAuth.mockReturnValue({ session, loading: false });
    mockFetchUnreadNotifications.mockResolvedValue([]);

    const { rerender } = renderHook(() => useNotifications());
    await waitFor(() => expect(mockFetchUnreadNotifications).toHaveBeenCalledTimes(1));

    mockUseAuth.mockReturnValue({
      session: { ...session, access_token: 'rotated-token' },
      loading: false,
    });
    rerender();

    await act(async () => {
      await Promise.resolve();
    });

    expect(mockFetchUnreadNotifications).toHaveBeenCalledTimes(1);
  });

  it('marks realtime unavailable on channel timeout', async () => {
    mockUseAuth.mockReturnValue({ session: buildSession(), loading: false });
    mockFetchUnreadNotifications.mockResolvedValue([]);

    const { result } = renderHook(() => useNotifications());
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => {
      subscribeCallback?.('TIMED_OUT');
    });

    await waitFor(() => expect(result.current.realtimeAvailable).toBe(false));
  });

  it('auto-resolves stale notifications in background after fetch', async () => {
    mockUseAuth.mockReturnValue({ session: buildSession(), loading: false });
    mockFetchUnreadNotifications.mockResolvedValue([wateringNotification]);

    let resolveAuto: (value: AppNotification[]) => void = () => undefined;
    mockAutoResolveNotifications.mockReturnValue(
      new Promise<AppNotification[]>((resolve) => {
        resolveAuto = resolve;
      }),
    );

    const { result } = renderHook(() => useNotifications());

    // Immediately after fetch, the raw list is shown.
    await waitFor(() => expect(result.current.items).toEqual([wateringNotification]));
    expect(mockAutoResolveNotifications).toHaveBeenCalledWith([wateringNotification]);

    // After auto-resolve completes, stale items are removed.
    await act(async () => {
      resolveAuto([]);
    });

    await waitFor(() => expect(result.current.items).toEqual([]));
  });

  it('refresh without session clears items', async () => {
    mockUseAuth.mockReturnValue({ session: buildSession(), loading: false });
    mockFetchUnreadNotifications.mockResolvedValue([wateringNotification]);

    const { result, rerender } = renderHook(() => useNotifications());
    await waitFor(() => expect(result.current.items).toHaveLength(1));

    mockUseAuth.mockReturnValue({ session: null, loading: false });
    rerender();
    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.items).toEqual([]);
    expect(result.current.loading).toBe(false);
    expect(mockFetchUnreadNotifications).toHaveBeenCalledTimes(1);
  });

  it('removeItem drops a notification by id', async () => {
    mockUseAuth.mockReturnValue({ session: buildSession(), loading: false });
    mockFetchUnreadNotifications.mockResolvedValue([wateringNotification]);

    const { result } = renderHook(() => useNotifications());
    await waitFor(() => expect(result.current.items).toHaveLength(1));

    act(() => {
      result.current.removeItem('n-1');
    });

    expect(result.current.items).toEqual([]);
    expect(result.current.unreadCount).toBe(0);
  });

  it('adds incoming broadcast notifications and deduplicates by id', async () => {
    mockUseAuth.mockReturnValue({ session: buildSession(), loading: false });
    mockFetchUnreadNotifications.mockResolvedValue([]);

    const { result } = renderHook(() => useNotifications());
    await waitFor(() => expect(result.current.loading).toBe(false));

    const incoming: AppNotification = {
      ...wateringNotification,
      id: 'n-broadcast',
    };

    act(() => {
      broadcastHandler?.({ payload: incoming });
    });

    expect(result.current.items).toEqual([incoming]);

    act(() => {
      broadcastHandler?.({ payload: incoming });
    });

    expect(result.current.items).toHaveLength(1);
  });

  it('shows toast for incoming notification when document has focus', async () => {
    mockUseAuth.mockReturnValue({ session: buildSession(), loading: false });
    mockFetchUnreadNotifications.mockResolvedValue([]);
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);

    const { result } = renderHook(() => useNotifications());
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => {
      broadcastHandler?.({ payload: wateringNotification });
    });

    expect(mockNotificationsShow).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Monstera needs water', color: WATERING_COLOR }),
    );

    vi.mocked(document.hasFocus).mockRestore();
  });

  it('shows a red toast for offline notifications when document has focus', async () => {
    mockUseAuth.mockReturnValue({ session: buildSession(), loading: false });
    mockFetchUnreadNotifications.mockResolvedValue([]);
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);

    const { result } = renderHook(() => useNotifications());
    await waitFor(() => expect(result.current.loading).toBe(false));

    const offlineNotification: AppNotification = {
      id: 'n-offline',
      type: 'offline',
      title: 'Device offline',
      body: 'Sensor lost connection',
      payload: { plants: [{ plantId: 1, plantName: 'Monstera', lastSeenAt: null }] },
      created_at: '2026-07-06T08:00:00Z',
    };

    act(() => {
      broadcastHandler?.({ payload: offlineNotification });
    });

    expect(mockNotificationsShow).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Monstera is offline', color: 'red' }),
    );

    vi.mocked(document.hasFocus).mockRestore();
  });

  it('shows a green toast and refreshes the garden for a returned expedition', async () => {
    mockUseAuth.mockReturnValue({ session: buildSession(), loading: false });
    mockFetchUnreadNotifications.mockResolvedValue([]);
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

    const { result } = renderHook(() => useNotifications());
    await waitFor(() => expect(result.current.loading).toBe(false));

    const returned: AppNotification = {
      id: 'n-returned',
      type: 'expedition_returned',
      title: 'stored',
      body: 'stored',
      payload: { expeditionId: 'e1', destinationId: 'moss_lane' },
      created_at: '2026-07-06T08:00:00Z',
    };

    act(() => {
      broadcastHandler?.({ payload: returned });
    });

    expect(result.current.items).toContainEqual(returned);
    expect(mockNotificationsShow).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Explorers returned', color: 'green' }),
    );
    expect(dispatchSpy).toHaveBeenCalled();

    vi.mocked(document.hasFocus).mockRestore();
    dispatchSpy.mockRestore();
  });

  it('does not show a toast for incoming achievement notifications even when document has focus', async () => {
    mockUseAuth.mockReturnValue({ session: buildSession(), loading: false });
    mockFetchUnreadNotifications.mockResolvedValue([]);
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);

    const { result } = renderHook(() => useNotifications());
    await waitFor(() => expect(result.current.loading).toBe(false));

    const achievementNotification: AppNotification = {
      id: 'n-achievement',
      type: 'achievement',
      title: 'Sprout Wars',
      body: 'Create your first plant.',
      payload: { achievementKey: 'hello_my_name_is', garden_element: 'sprout' } as AppNotification['payload'],
      created_at: new Date().toISOString(),
    };

    act(() => {
      broadcastHandler?.({ payload: achievementNotification });
    });

    expect(result.current.items).toContainEqual(achievementNotification);
    expect(mockNotificationsShow).not.toHaveBeenCalled();

    vi.mocked(document.hasFocus).mockRestore();
  });

  it('clearAll removes all items', async () => {
    mockUseAuth.mockReturnValue({ session: buildSession(), loading: false });
    mockFetchUnreadNotifications.mockResolvedValue([wateringNotification]);

    const { result } = renderHook(() => useNotifications());
    await waitFor(() => expect(result.current.items).toHaveLength(1));

    act(() => {
      result.current.clearAll();
    });

    expect(result.current.items).toEqual([]);
    expect(result.current.unreadCount).toBe(0);
  });

  it('polls when realtime channel errors', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      mockUseAuth.mockReturnValue({ session: buildSession(), loading: false });
      mockFetchUnreadNotifications.mockResolvedValue([]);

      renderHook(() => useNotifications());
      await waitFor(() => expect(mockFetchUnreadNotifications).toHaveBeenCalledTimes(1));

      act(() => {
        subscribeCallback?.('CHANNEL_ERROR');
      });

      mockFetchUnreadNotifications.mockResolvedValue([wateringNotification]);

      await act(async () => {
        vi.advanceTimersByTime(30 * 60 * 1000);
      });

      await waitFor(() => expect(mockFetchUnreadNotifications).toHaveBeenCalledTimes(2));
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops loading when the initial unread fetch fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mockUseAuth.mockReturnValue({ session: buildSession(), loading: false });
    mockFetchUnreadNotifications.mockRejectedValue(new Error('Inbox unavailable'));

    const { result } = renderHook(() => useNotifications());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.items).toEqual([]);
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('keeps items when refresh fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mockUseAuth.mockReturnValue({ session: buildSession(), loading: false });
    mockFetchUnreadNotifications.mockResolvedValue([wateringNotification]);

    const { result } = renderHook(() => useNotifications());
    await waitFor(() => expect(result.current.items).toHaveLength(1));

    mockFetchUnreadNotifications.mockRejectedValue(new Error('Refresh failed'));
    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.items).toEqual([wateringNotification]);
    expect(result.current.loading).toBe(false);
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('logs when auto-resolve fails after the initial fetch', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mockUseAuth.mockReturnValue({ session: buildSession(), loading: false });
    mockFetchUnreadNotifications.mockResolvedValue([wateringNotification]);
    mockAutoResolveNotifications.mockRejectedValue(new Error('Resolve failed'));

    const { result } = renderHook(() => useNotifications());

    await waitFor(() => expect(result.current.items).toEqual([wateringNotification]));
    await waitFor(() => expect(consoleError).toHaveBeenCalled());
    consoleError.mockRestore();
  });

  it('logs when auto-resolve fails during refresh', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mockUseAuth.mockReturnValue({ session: buildSession(), loading: false });
    mockFetchUnreadNotifications.mockResolvedValue([wateringNotification]);

    const { result } = renderHook(() => useNotifications());
    await waitFor(() => expect(result.current.items).toHaveLength(1));

    mockAutoResolveNotifications.mockRejectedValue(new Error('Resolve failed'));
    await act(async () => {
      await result.current.refresh();
    });

    await waitFor(() => expect(consoleError).toHaveBeenCalled());
    consoleError.mockRestore();
  });

  it('ignores broadcast payloads without an id', async () => {
    mockUseAuth.mockReturnValue({ session: buildSession(), loading: false });
    mockFetchUnreadNotifications.mockResolvedValue([]);

    const { result } = renderHook(() => useNotifications());
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => {
      broadcastHandler?.({ payload: { ...wateringNotification, id: '' } });
    });

    expect(result.current.items).toEqual([]);
  });
});
