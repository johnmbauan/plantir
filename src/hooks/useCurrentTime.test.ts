import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useCurrentTime } from './useCurrentTime';

describe('useCurrentTime', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns the time when it first renders', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-06T12:00:00Z'));

    const { result } = renderHook(() => useCurrentTime());

    expect(result.current).toBe(Date.parse('2026-07-06T12:00:00Z'));
  });

  it('moves forward once each interval', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-06T12:00:00Z'));
    const { result } = renderHook(() => useCurrentTime(1000));

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(result.current).toBe(Date.parse('2026-07-06T12:00:03Z'));
  });

  it('stops updating once it is no longer used', () => {
    vi.useFakeTimers();
    const clearInterval = vi.spyOn(window, 'clearInterval');
    const { unmount } = renderHook(() => useCurrentTime());

    unmount();

    expect(clearInterval).toHaveBeenCalled();
  });
});
