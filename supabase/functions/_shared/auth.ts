// Holds the two ways a function talks to Supabase: as the signed-in caller, or with the service
// role key.

import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { HttpError, readRequiredEnv } from "./http.ts";

/** Holds the signed-in caller and a Supabase client that acts as them, so row-level security applies. */
export interface SignedInCaller {
  user: User;
  userClient: SupabaseClient;
}

/**
 * Finds the user who signed the request, from its Authorization header. A request with no header
 * or a token Supabase rejects becomes a 401.
 */
export async function findSignedInCaller(req: Request): Promise<SignedInCaller> {
  const supabaseUrl = readRequiredEnv("SUPABASE_URL");
  const anonKey = readRequiredEnv("SUPABASE_ANON_KEY");
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) throw new HttpError(401, "Unauthorized");

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error } = await userClient.auth.getUser();
  if (error || !user) throw new HttpError(401, "Unauthorized");
  return { user, userClient };
}

/** Creates a Supabase client with the service role key, which bypasses row-level security. */
export function createServiceRoleClient(): SupabaseClient {
  return createClient(readRequiredEnv("SUPABASE_URL"), readRequiredEnv("SUPABASE_SERVICE_ROLE_KEY"));
}
