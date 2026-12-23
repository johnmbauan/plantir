import type { User } from "@supabase/supabase-js";
import supabase from "@/supabase";

/**
 * Reads the signed-in user from the local session, without a network call, and throws when no one
 * is signed in. AuthContext already checks the token with getUser when the session starts, and
 * services only need user.id for their filters; row-level security still enforces access.
 */
export async function readSignedInUser(): Promise<User> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) throw new Error("Not authenticated");
  return session.user;
}

/** Reads the signed-in user from the local session, or null when no one is signed in. */
export async function readSessionUser(): Promise<User | null> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.user ?? null;
}
