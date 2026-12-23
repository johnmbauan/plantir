// Edge function that the sensor firmware calls to finish pairing. It checks the anon key and the
// request, then registers the sensor (see registration.ts). The firmware only checks for a 200.

import { buildErrorResponse, HttpError, jsonResponse, readJsonBody, readRequiredEnv } from "../_shared/http.ts";
import { withDatabaseConnection } from "../_shared/postgres.ts";
import { registerDevice } from "./registration.ts";

/** Holds what the firmware sends. */
interface RegisterDeviceRequest {
  token?: string;
  serialNumber?: string;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, {}, 405);

  try {
    const anonKey = readRequiredEnv("SUPABASE_ANON_KEY");
    const databaseUrl = readRequiredEnv("SUPABASE_DB_URL");
    if (req.headers.get("apikey") !== anonKey) throw new HttpError(401, "Unauthorized");

    const body = await readJsonBody<RegisterDeviceRequest>(req);
    const token = body.token?.trim();
    const serialNumber = body.serialNumber?.trim();
    if (!token || !serialNumber) throw new HttpError(400, "token and serialNumber are required");

    const result = await withDatabaseConnection(
      databaseUrl,
      (connection) => registerDevice(connection, token, serialNumber),
    );
    return jsonResponse(result);
  } catch (error) {
    return buildErrorResponse(error, "register-device");
  }
});
