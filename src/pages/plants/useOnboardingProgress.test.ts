import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { ONBOARDING_CHANGED_EVENT } from '@/constants/onboarding';
import { EMPTY_ONBOARDING, type OnboardingProgress } from '@/services/onboardingService';
import { useOnboardingProgress } from './useOnboardingProgress';

const fetchOnboarding = vi.fn();
const dismissOnboarding = vi.fn();
const skipOnboardingStep = vi.fn();
let signedInUser: { id: string } | null = { id: 'user-1' };

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: signedInUser }) }));
vi.mock('@/services/onboardingService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/onboardingService')>();
  return {
    ...actual,
    fetchOnboarding: (...args: unknown[]) => fetchOnboarding(...args),
    dismissOnboarding: (...args: unknown[]) => dismissOnboarding(...args),
    skipOnboardingStep: (...args: unknown[]) => skipOnboardingStep(...args),
  };
});

/** Builds onboarding progress with nothing done, plus the given changes. */
function buildProgress(changes: Partial<OnboardingProgress> = {}): OnboardingProgress {
  return { ...EMPTY_ONBOARDING, ...changes };
}

describe('useOnboardingProgress', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    signedInUser = { id: 'user-1' };
    fetchOnboarding.mockResolvedValue(buildProgress());
    dismissOnboarding.mockResolvedValue(undefined);
    skipOnboardingStep.mockResolvedValue(undefined);
  });

  it('loads the progress of the signed-in user', async () => {
    const { result } = renderHook(() => useOnboardingProgress());

    expect(result.current.progress).toBeNull();
    await waitFor(() => expect(result.current.progress).toEqual(buildProgress()));
  });

  it('loads nothing when nobody is signed in', async () => {
    signedInUser = null;
    const { result } = renderHook(() => useOnboardingProgress());

    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.progress).toBeNull();
    expect(fetchOnboarding).not.toHaveBeenCalled();
  });

  it('gives no progress when it fails to load', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchOnboarding.mockRejectedValue(new Error('Load failed'));
    const { result } = renderHook(() => useOnboardingProgress());

    await waitFor(() => expect(consoleError).toHaveBeenCalled());
    expect(result.current.progress).toBeNull();
    consoleError.mockRestore();
  });

  it('loads again when onboarding changes and keeps the old progress meanwhile', async () => {
    const located = buildProgress({ completedLocationAt: '2026-08-30T00:00:00Z' });
    let finishReload!: (progress: OnboardingProgress) => void;
    fetchOnboarding
      .mockResolvedValueOnce(buildProgress())
      .mockReturnValueOnce(new Promise((resolve) => (finishReload = resolve)));
    const { result } = renderHook(() => useOnboardingProgress());
    await waitFor(() => expect(result.current.progress).toEqual(buildProgress()));

    act(() => {
      window.dispatchEvent(new Event(ONBOARDING_CHANGED_EVENT));
    });
    expect(fetchOnboarding).toHaveBeenCalledTimes(2);
    expect(result.current.progress).toEqual(buildProgress());

    await act(async () => finishReload(located));
    expect(result.current.progress).toEqual(located);
  });

  it('stops listening for changes once it is gone', async () => {
    const { result, unmount } = renderHook(() => useOnboardingProgress());
    await waitFor(() => expect(result.current.progress).not.toBeNull());

    unmount();
    window.dispatchEvent(new Event(ONBOARDING_CHANGED_EVENT));

    expect(fetchOnboarding).toHaveBeenCalledTimes(1);
  });

  it('marks a skipped step at once and saves it', async () => {
    const { result } = renderHook(() => useOnboardingProgress());
    await waitFor(() => expect(result.current.progress).not.toBeNull());

    act(() => result.current.skipStep('location'));
    expect(result.current.progress?.skippedLocationAt).toEqual(expect.any(String));
    expect(result.current.progress?.skippedNotificationsAt).toBeNull();

    act(() => result.current.skipStep('notifications'));
    expect(result.current.progress?.skippedNotificationsAt).toEqual(expect.any(String));
    expect(skipOnboardingStep).toHaveBeenCalledWith('location');
    expect(skipOnboardingStep).toHaveBeenCalledWith('notifications');
  });

  it('logs a skip that could not be saved', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    skipOnboardingStep.mockRejectedValue(new Error('Save failed'));
    const { result } = renderHook(() => useOnboardingProgress());
    await waitFor(() => expect(result.current.progress).not.toBeNull());

    act(() => result.current.skipStep('location'));

    await waitFor(() => expect(consoleError).toHaveBeenCalledWith(new Error('Save failed')));
    consoleError.mockRestore();
  });

  it('marks the checklist dismissed at once and saves it', async () => {
    const { result } = renderHook(() => useOnboardingProgress());
    await waitFor(() => expect(result.current.progress).not.toBeNull());

    act(() => result.current.dismiss());

    expect(result.current.progress?.dismissedAt).toEqual(expect.any(String));
    expect(dismissOnboarding).toHaveBeenCalledTimes(1);
  });

  it('logs a dismissal that could not be saved', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    dismissOnboarding.mockRejectedValue(new Error('Save failed'));
    const { result } = renderHook(() => useOnboardingProgress());
    await waitFor(() => expect(result.current.progress).not.toBeNull());

    act(() => result.current.dismiss());

    await waitFor(() => expect(consoleError).toHaveBeenCalledWith(new Error('Save failed')));
    consoleError.mockRestore();
  });

  it('changes nothing when there is no progress to change', async () => {
    fetchOnboarding.mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useOnboardingProgress());

    act(() => result.current.skipStep('location'));
    act(() => result.current.dismiss());

    expect(result.current.progress).toBeNull();
  });
});
