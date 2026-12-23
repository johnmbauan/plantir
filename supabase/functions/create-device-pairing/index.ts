// Edge function called by the web app to initiate a device pairing flow.
// It generates a one-time pairing token and bundles it with the project URL
// and anon key into a single string that the user can transfer to their
// device (e.g. via QR code or manual entry). The device then calls
// register-device with that bundle to complete the pairing.

import { createServiceRoleClient, findSignedInCaller, type SignedInCaller } from "../_shared/auth.ts";
import {
  buildErrorResponse,
  CORS_HEADERS,
  HttpError,
  jsonResponse,
  optionsResponse,
  readJsonBody,
  readRequiredEnv,
} from "../_shared/http.ts";

const PAIRING_TTL_MINUTES = 30;
const BUNDLE_DELIMITER = "###";

interface CreatePairingRequest {
  plantId?: number | null;
}

/** Checks that the plant the sensor will be assigned to belongs to the caller, or answers 404. */
async function checkPlantBelongsToCaller(plantId: number, { user, userClient }: SignedInCaller): Promise<void> {
  const { data: plant, error } = await userClient
    .from("plants")
    .select("id")
    .eq("id", plantId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw error;
  if (!plant) throw new HttpError(404, "Plant not found");
}

/** Makes a one-time pairing token: 64 letters and digits. */
function createPairingToken(): string {
  return crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return optionsResponse(req, CORS_HEADERS);
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, CORS_HEADERS, 405);

  try {
    const caller = await findSignedInCaller(req);
    const body = await readJsonBody<CreatePairingRequest>(req);

    const plantId = body.plantId ?? null;
    if (plantId != null) await checkPlantBelongsToCaller(plantId, caller);

    const token = createPairingToken();
    const expiresAt = new Date(Date.now() + PAIRING_TTL_MINUTES * 60 * 1000).toISOString();
    const { data: row, error: insertError } = await createServiceRoleClient()
      .from("device_pairing_tokens")
      .insert({ token, user_id: caller.user.id, plant_id: plantId, expires_at: expiresAt })
      .select("id, expires_at")
      .single();
    if (insertError) throw insertError;
    if (!row) throw new Error("The pairing token insert returned no row");

    const supabaseUrl = readRequiredEnv("SUPABASE_URL");
    const anonKey = readRequiredEnv("SUPABASE_ANON_KEY");
    const bundle = `${supabaseUrl}${BUNDLE_DELIMITER}${anonKey}${BUNDLE_DELIMITER}${token}`;
    return jsonResponse({ tokenId: row.id, bundle, expiresAt: row.expires_at }, CORS_HEADERS);
  } catch (error) {
    return buildErrorResponse(error, "create-device-pairing", CORS_HEADERS);
  }
});
