// Lightweight cron target: hit PostgREST so its DB pool stays warm.

import { createServiceRoleClient } from "../_shared/auth.ts";
import { buildErrorResponse, HttpError, isCronRequest, jsonResponse } from "../_shared/http.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST" && req.method !== "GET") {
    return jsonResponse({ error: "Method not allowed" }, {}, 405);
  }

  try {
    const admin = createServiceRoleClient();
    if (!isCronRequest(req)) throw new HttpError(401, "Unauthorized");

    const { error } = await admin.from("devices").select("id").limit(1);
    if (error) {
      console.error("db-keepalive PostgREST ping failed:", error.message);
      return jsonResponse({ ok: false }, {}, 500);
    }
    return jsonResponse({ ok: true });
  } catch (error) {
    return buildErrorResponse(error, "db-keepalive");
  }
});
