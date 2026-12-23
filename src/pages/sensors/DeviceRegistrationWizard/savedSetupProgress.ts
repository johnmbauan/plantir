import type { PairingBundle } from "@/types";

/** Names the saved progress. The name changed when the setup code and the instructions became one step. */
const STORAGE_KEY = "plantir.sensorSetupProgress.v2";
const FIRST_SAVED_STEP = 1;
const LAST_SAVED_STEP = 2;

/**
 * Holds how far a person got in sensor setup once the setup code exists, so that closing or
 * reloading the page loses nothing. Joining the sensor's Wi-Fi can cut a phone off the internet,
 * and some phones reload the page when it comes back.
 */
export interface SavedSetupProgress {
  /** The account that made the setup code: only that account may continue with it. */
  userId: string;
  /** The step to return to: connecting the sensor with the setup code, or waiting for it. */
  step: number;
  plantId: string | null;
  pairing: PairingBundle;
}

/** Tells whether a value read back from storage has the shape of saved progress. */
function isSavedSetupProgress(value: unknown): value is SavedSetupProgress {
  if (typeof value !== "object" || value === null) return false;
  const progress = value as Partial<SavedSetupProgress>;
  return typeof progress.userId === "string"
    && typeof progress.step === "number"
    && progress.step >= FIRST_SAVED_STEP
    && progress.step <= LAST_SAVED_STEP
    && (progress.plantId === null || typeof progress.plantId === "string")
    && typeof progress.pairing?.tokenId === "string"
    && typeof progress.pairing?.bundle === "string"
    && typeof progress.pairing?.expiresAt === "string";
}

/** Saves how far setup got. Progress before the setup code exists is not worth saving. */
export function saveSetupProgress(progress: SavedSetupProgress): void {
  if (progress.step < FIRST_SAVED_STEP || progress.step > LAST_SAVED_STEP) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // A browser that refuses storage only loses the chance to continue later.
  }
}

/** Forgets the saved progress, when setup ends or the person cancels it. */
export function forgetSetupProgress(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was saved in a browser that refuses storage.
  }
}

/**
 * Reads the progress that this account saved, or null when there is none, it belongs to another
 * account, or its setup code has expired. Expired progress is forgotten.
 */
export function readSavedSetupProgress(userId: string, now = Date.now()): SavedSetupProgress | null {
  let saved: unknown;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
  } catch {
    return null;
  }
  if (!isSavedSetupProgress(saved) || saved.userId !== userId) return null;
  if (Date.parse(saved.pairing.expiresAt) <= now) {
    forgetSetupProgress();
    return null;
  }
  return saved;
}
