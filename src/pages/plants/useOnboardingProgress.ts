import { useCallback, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { useAsyncData } from "@/hooks/useAsyncData";
import { ONBOARDING_CHANGED_EVENT, type SkippableOnboardingStep } from "@/constants/onboarding";
import {
  dismissOnboarding,
  fetchOnboarding,
  skipOnboardingStep,
  type OnboardingProgress,
} from "@/services/onboardingService";

/** Reads the onboarding progress, or gives null when it cannot be read so the checklist stays hidden. */
async function readOnboardingProgressOrNull(): Promise<OnboardingProgress | null> {
  try {
    return await fetchOnboarding();
  } catch (err) {
    console.error(err);
    return null;
  }
}

/** Holds the signed-in user's onboarding progress and the two changes the checklist makes to it. */
export interface OnboardingProgressState {
  /** Holds the progress, or null while it first loads, when nobody is signed in, or when it failed to load. */
  progress: OnboardingProgress | null;
  /** Hides a step on screen at once, then saves that it was skipped. */
  skipStep: (step: SkippableOnboardingStep) => void;
  /** Hides the checklist on screen at once, then saves that it was dismissed. */
  dismiss: () => void;
}

/**
 * Loads the onboarding progress of the signed-in user and loads it again whenever the app says
 * onboarding changed. The progress on screen stays there while it loads again, so the checklist
 * does not blink.
 */
export function useOnboardingProgress(): OnboardingProgressState {
  const { user } = useAuth();
  const isSignedIn = user != null;
  const { data, reload, setData } = useAsyncData(readOnboardingProgressOrNull, {
    isEnabled: isSignedIn,
    reloadKey: user?.id,
    keepsDataWhileLoading: true,
  });

  useEffect(() => {
    if (!isSignedIn) return;
    const reloadProgress = () => {
      void reload();
    };
    window.addEventListener(ONBOARDING_CHANGED_EVENT, reloadProgress);
    return () => window.removeEventListener(ONBOARDING_CHANGED_EVENT, reloadProgress);
  }, [isSignedIn, reload]);

  const skipStep = useCallback(
    (step: SkippableOnboardingStep) => {
      const skippedAt = new Date().toISOString();
      setData((current) => {
        if (!current) return current ?? null;
        return step === "location"
          ? { ...current, skippedLocationAt: skippedAt }
          : { ...current, skippedNotificationsAt: skippedAt };
      });
      void skipOnboardingStep(step).catch((err) => {
        console.error(err);
      });
    },
    [setData],
  );

  const dismiss = useCallback(() => {
    const dismissedAt = new Date().toISOString();
    setData((current) => (current ? { ...current, dismissedAt } : (current ?? null)));
    void dismissOnboarding().catch((err) => {
      console.error(err);
    });
  }, [setData]);

  return { progress: data ?? null, skipStep, dismiss };
}
