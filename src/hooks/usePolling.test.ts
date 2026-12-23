import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { usePolling, type PollingOptions } from './usePolling';

/** Renders the hook with options the test can change. */
function renderPolling(options: PollingOptions) {
  return renderHook((currentOptions: PollingOptions) => usePolling(currentOptions), { initialProps: options });
}

/** Moves the fake clock forward and lets the polls it starts finish. */
async function advanceTime(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe('usePolling', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('polls once each interval, starting after the first wait', async () => {
    const poll = vi.fn().mockResolvedValue('continue');
    renderPolling({ isEnabled: true, intervalMs: 1000, poll });

    expect(poll).not.toHaveBeenCalled();
    await advanceTime(1000);
    expect(poll).toHaveBeenCalledTimes(1);
    await advanceTime(2000);
    expect(poll).toHaveBeenCalledTimes(3);
  });

  it('never starts a poll while the previous one is still running', async () => {
    let finishPoll!: () => void;
    const poll = vi.fn(
      () => new Promise<'continue'>((resolve) => {
        finishPoll = () => resolve('continue');
      }),
    );
    renderPolling({ isEnabled: true, intervalMs: 1000, poll });

    await advanceTime(5000);
    expect(poll).toHaveBeenCalledTimes(1);

    await act(async () => finishPoll());
    await advanceTime(1000);
    expect(poll).toHaveBeenCalledTimes(2);
  });

  it('stops when a poll says there is no need to ask again', async () => {
    const poll = vi.fn().mockResolvedValue('stop');
    renderPolling({ isEnabled: true, intervalMs: 1000, poll });

    await advanceTime(5000);

    expect(poll).toHaveBeenCalledTimes(1);
  });

  it('logs a poll that throws and keeps polling', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const poll = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue('continue');
    renderPolling({ isEnabled: true, intervalMs: 1000, poll });

    await advanceTime(2000);

    expect(consoleError).toHaveBeenCalledWith('A poll failed:', expect.any(Error));
    expect(poll).toHaveBeenCalledTimes(2);
    consoleError.mockRestore();
  });

  it('gives up after the timeout and calls onTimeout once', async () => {
    const poll = vi.fn().mockResolvedValue('continue');
    const onTimeout = vi.fn();
    renderPolling({ isEnabled: true, intervalMs: 1000, timeoutMs: 2500, poll, onTimeout });

    await advanceTime(6000);

    expect(poll).toHaveBeenCalledTimes(2);
    expect(onTimeout).toHaveBeenCalledTimes(1);
  });

  it('does not poll while turned off, and stops when turned off', async () => {
    const poll = vi.fn().mockResolvedValue('continue');
    const { rerender } = renderPolling({ isEnabled: false, intervalMs: 1000, poll });
    await advanceTime(3000);
    expect(poll).not.toHaveBeenCalled();

    rerender({ isEnabled: true, intervalMs: 1000, poll });
    await advanceTime(1000);
    rerender({ isEnabled: false, intervalMs: 1000, poll });
    await advanceTime(3000);

    expect(poll).toHaveBeenCalledTimes(1);
  });

  it('starts over with a new timeout when the restart key changes', async () => {
    const poll = vi.fn().mockResolvedValue('continue');
    const onTimeout = vi.fn();
    const options = { isEnabled: true, intervalMs: 1000, timeoutMs: 1500, poll, onTimeout };
    const { rerender } = renderPolling({ ...options, restartKey: 0 });
    await advanceTime(3000);
    expect(onTimeout).toHaveBeenCalledTimes(1);

    rerender({ ...options, restartKey: 1 });
    await advanceTime(1000);

    expect(poll).toHaveBeenCalledTimes(2);
  });

  it('uses the latest poll without starting over', async () => {
    const firstPoll = vi.fn().mockResolvedValue('continue');
    const latestPoll = vi.fn().mockResolvedValue('continue');
    const { rerender } = renderPolling({ isEnabled: true, intervalMs: 1000, poll: firstPoll });
    await advanceTime(500);

    rerender({ isEnabled: true, intervalMs: 1000, poll: latestPoll });
    await advanceTime(500);

    expect(firstPoll).not.toHaveBeenCalled();
    expect(latestPoll).toHaveBeenCalledTimes(1);
  });
});
