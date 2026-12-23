import type { User } from "@supabase/supabase-js";
import { PLANTS_PATH, SET_PASSWORD_PATH } from "@/constants/routes";

const MIN_PASSWORD_LENGTH = 8;

const PENDING_PASSWORD_SETUP_KEY = "plantir:needs_password_setup";

function isInviteCallbackUrl(url: string = window.location.href): boolean {
  const { hash, search } = new URL(url);
  const hashParams = new URLSearchParams(hash.replace(/^#/, ""));
  const searchParams = new URLSearchParams(search);
  return hashParams.get("type") === "invite" || searchParams.get("type") === "invite";
}

/** Remembers, for this browser tab, that the person arrived from an invite and still has to choose a password. */
export function markPendingPasswordSetup(): void {
  sessionStorage.setItem(PENDING_PASSWORD_SETUP_KEY, "1");
}

/** Forgets that the person still has to choose a password, once they have. */
export function clearPendingPasswordSetup(): void {
  sessionStorage.removeItem(PENDING_PASSWORD_SETUP_KEY);
}

function hasPendingPasswordSetupFlag(): boolean {
  return sessionStorage.getItem(PENDING_PASSWORD_SETUP_KEY) === "1";
}

/** Remembers a pending password setup when the address is the link from an invite email, and says whether it was. */
export function captureInviteCallbackFromUrl(url: string = window.location.href): boolean {
  if (!isInviteCallbackUrl(url)) return false;

  markPendingPasswordSetup();
  return true;
}

function metadataNeedsPasswordSetup(user: User | undefined): boolean {
  const value = user?.user_metadata?.needs_password_setup;
  return value === true || value === "true";
}

/** Says whether the person still has to choose a password, from their account or from the invite link they opened. */
export function needsPasswordSetup(user: User | undefined): boolean {
  return metadataNeedsPasswordSetup(user) || hasPendingPasswordSetupFlag();
}

/** Says whether a new password is long enough and has an uppercase letter and a number. */
export function isPasswordStrongEnough(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH && /[A-Z]/.test(password) && /\d/.test(password);
}

/** Works out where a signed-in person goes from a sign-in page: to choose a password first, or to their plants. */
export function getSignedInDestination(user: User | undefined): string {
  return needsPasswordSetup(user) ? SET_PASSWORD_PATH : PLANTS_PATH;
}
