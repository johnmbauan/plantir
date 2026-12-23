// Scheduled job that sends watering and offline alerts on Telegram, in the app and by email, at
// each user's chosen hour.

import { buildErrorResponse, HttpError, isCronRequest, jsonResponse, readRequiredEnv } from "../_shared/http.ts";
import { withDatabaseConnection } from "../_shared/postgres.ts";
import { sendOfflineAlerts, sendWateringAlerts } from "./alerts.ts";
import { sendEmailDigests } from "./email.ts";

const DEFAULT_APP_ORIGIN = "https://plantir.green";

Deno.serve(async (req) => {
  try {
    const botToken = readRequiredEnv("TELEGRAM_BOT_TOKEN");
    const databaseUrl = readRequiredEnv("SUPABASE_DB_URL");
    readRequiredEnv("SUPABASE_URL");
    readRequiredEnv("SUPABASE_SERVICE_ROLE_KEY");
    if (!isCronRequest(req)) throw new HttpError(401, "Unauthorized");

    const appOrigin = Deno.env.get("APP_ORIGIN") || DEFAULT_APP_ORIGIN;
    return await withDatabaseConnection(databaseUrl, async (connection) => {
      const [watering, offline] = await Promise.all([
        sendWateringAlerts(connection, botToken),
        sendOfflineAlerts(connection, botToken),
      ]);

      const email = await sendEmailDigests(
        connection,
        watering.digestItems,
        offline.digestItems,
        Deno.env.get("RESEND_API_KEY"),
        Deno.env.get("RESEND_FROM"),
        appOrigin,
      );

      return jsonResponse({
        success: true,
        wateringAlertsSent: watering.alerts.length,
        offlineAlertsSent: offline.alerts.length,
        emailDigestsSent: email.sent,
        details: { watering: watering.alerts, offline: offline.alerts, email },
      });
    });
  } catch (error) {
    return buildErrorResponse(error, "alert-notifier");
  }
});
