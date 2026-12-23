// Pushes events to a user's private Supabase Realtime channel, so open pages update live.

import { stringifyJsonWithBigInts } from "./json.ts";

/**
 * Pushes an event to the user's private channel, `user:<id>`. It signs in with the project URL
 * and service role key that Supabase sets for every function. Failures are logged and never
 * thrown, because a lost broadcast must not undo the change it announces.
 */
export async function broadcastToUser(
  userId: string,
  event: string,
  payload: Record<string, unknown>,
): Promise<void> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("Realtime broadcast skipped: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set");
    return;
  }

  try {
    const response = await fetch(`${supabaseUrl}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        "Content-Type": "application/json",
      },
      body: stringifyJsonWithBigInts({
        messages: [{ topic: `user:${userId}`, event, payload, private: true }],
      }),
    });
    if (!response.ok) console.error("Realtime broadcast error:", await response.text());
  } catch (error) {
    console.error("Realtime broadcast failed:", error);
  }
}
