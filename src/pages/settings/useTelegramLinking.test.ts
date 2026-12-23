import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useTelegramLinking } from './useTelegramLinking';

const createTelegramLink = vi.fn();
const fetchSettings = vi.fn();

vi.mock('@/services/telegramService', () => ({
  createTelegramLink: (...args: unknown[]) => createTelegramLink(...args),
}));

vi.mock('@/services/userSettingsService', () => ({
  fetchSettings: (...args: unknown[]) => fetchSettings(...args),
}));

const NOW = Date.parse('2026-07-06T12:00:00Z');
const link = {
  chatUrl: 'https://t.me/PlantirBot?start=abc',
  groupUrl: 'https://t.me/PlantirBot?startgroup=abc',
  expiresAt: '2026-07-06T12:15:00Z',
};

/** A stand-in for the tab the hook opens, so tests can see where it was sent. */
function pretendOpenedTab() {
  const tab = { location: { href: '' }, close: vi.fn() };
  const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
  return { tab, open };
}

async function waitMilliseconds(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
}

describe('useTelegramLinking', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    createTelegramLink.mockResolvedValue(link);
    fetchSettings.mockResolvedValue({ telegram_chat_id: '' });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('opens a tab during the press and sends it to the bot once the link exists', async () => {
    const { tab, open } = pretendOpenedTab();
    const { result } = renderHook(() => useTelegramLinking({ onLinked: vi.fn() }));

    await act(async () => {
      await result.current.startLinking('chat');
    });

    expect(open).toHaveBeenCalledWith('', '_blank');
    expect(tab.location.href).toBe(link.chatUrl);
    expect(result.current.openedLink).toEqual({ url: link.chatUrl, expiresAt: link.expiresAt });
  });

  it('opens the group link when the alerts go to a group', async () => {
    const { tab } = pretendOpenedTab();
    const { result } = renderHook(() => useTelegramLinking({ onLinked: vi.fn() }));

    await act(async () => {
      await result.current.startLinking('group');
    });

    expect(tab.location.href).toBe(link.groupUrl);
  });

  it('still waits when the browser blocks the new tab, so the person can open the link themselves', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    const { result } = renderHook(() => useTelegramLinking({ onLinked: vi.fn() }));

    await act(async () => {
      await result.current.startLinking('chat');
    });

    expect(result.current.openedLink?.url).toBe(link.chatUrl);
  });

  it('closes the tab and says so when the link cannot be made', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { tab } = pretendOpenedTab();
    createTelegramLink.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useTelegramLinking({ onLinked: vi.fn() }));

    await act(async () => {
      await result.current.startLinking('chat');
    });

    expect(tab.close).toHaveBeenCalled();
    expect(result.current.hasLinkFailed).toBe(true);
    expect(result.current.openedLink).toBeNull();
  });

  it('reports the chat once Telegram has linked it', async () => {
    pretendOpenedTab();
    const onLinked = vi.fn();
    const { result } = renderHook(() => useTelegramLinking({ onLinked }));
    await act(async () => {
      await result.current.startLinking('chat');
    });

    await waitMilliseconds(3000);
    expect(onLinked).not.toHaveBeenCalled();

    fetchSettings.mockResolvedValue({ telegram_chat_id: '4242' });
    await waitMilliseconds(3000);

    expect(onLinked).toHaveBeenCalledWith('4242');
    expect(result.current.openedLink).toBeNull();
  });

  it('stops waiting and says so when the link expires', async () => {
    pretendOpenedTab();
    const { result } = renderHook(() => useTelegramLinking({ onLinked: vi.fn() }));
    await act(async () => {
      await result.current.startLinking('chat');
    });

    vi.setSystemTime(Date.parse(link.expiresAt) + 1000);
    await waitMilliseconds(3000);

    expect(result.current.hasLinkExpired).toBe(true);
    expect(result.current.openedLink).toBeNull();
  });

  it('keeps waiting when a check fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    pretendOpenedTab();
    fetchSettings.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useTelegramLinking({ onLinked: vi.fn() }));
    await act(async () => {
      await result.current.startLinking('chat');
    });

    await waitMilliseconds(3000);

    expect(errorSpy).toHaveBeenCalledWith('Failed to check the Telegram link:', expect.any(Error));
    expect(result.current.openedLink).not.toBeNull();
  });

  it('stops waiting when the person cancels', async () => {
    pretendOpenedTab();
    const { result } = renderHook(() => useTelegramLinking({ onLinked: vi.fn() }));
    await act(async () => {
      await result.current.startLinking('chat');
    });

    act(() => result.current.cancelLinking());
    await waitMilliseconds(3000);

    expect(result.current.openedLink).toBeNull();
    expect(fetchSettings).not.toHaveBeenCalled();
  });
});
