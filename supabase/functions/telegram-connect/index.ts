// Edge function called by the Settings page to connect Telegram in one press.
// It answers two actions, sent as { action } in the body:
// - "createLink" makes a one-time code and returns links that open the bot with it, for a
//   private chat or for a group. Pressing Start sends the code to telegram-webhook.
// - "sendTest" sends a test message to the chat already linked to the account.

import { createClient } from "@supabase/supabase-js";
import { jsonResponse, optionsResponse } from "../_shared/http.ts";
import {
  getTelegramLinkLocale,
  getTelegramLinkTexts,
  sendTelegramText,
  TELEGRAM_LINK_TTL_MINUTES,
} from "../_shared/telegramLink.ts";

const CORS_ORIGIN_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

/** Asks Telegram for the bot's username, which the links to the bot need. */
async function findBotUsername(botToken: string): Promise<string | null> {
  const response = await fetch(`https://api.telegram.org/bot${botToken}/getMe`);
  const body = await response.json().catch(() => ({ ok: false }));
  return body.ok && typeof body.result?.username === "string" ? body.result.username : null;
}

/** Makes a code that Telegram accepts as a start parameter: 32 letters and digits. */
function createLinkToken(): string {
  return crypto.randomUUID().replace(/-/g, "");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return optionsResponse(req, CORS_ORIGIN_HEADERS);
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, CORS_ORIGIN_HEADERS, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: "Missing Supabase environment variables" }, CORS_ORIGIN_HEADERS, 500);
  }
  if (!botToken) return jsonResponse({ error: "Telegram bot not configured" }, CORS_ORIGIN_HEADERS, 500);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return jsonResponse({ error: "Unauthorized" }, CORS_ORIGIN_HEADERS, 401);
  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: { user }, error: userError } = await userClient.auth.getUser();
  if (userError || !user) return jsonResponse({ error: "Unauthorized" }, CORS_ORIGIN_HEADERS, 401);

  let body: { action?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, CORS_ORIGIN_HEADERS, 400);
  }

  if (body.action === "createLink") {
    const botUsername = await findBotUsername(botToken);
    if (!botUsername) return jsonResponse({ error: "telegram_error" }, CORS_ORIGIN_HEADERS, 502);

    const token = createLinkToken();
    const expiresAt = new Date(Date.now() + TELEGRAM_LINK_TTL_MINUTES * 60 * 1000).toISOString();
    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { error: insertError } = await adminClient
      .from("telegram_link_tokens")
      .insert({ token, user_id: user.id, expires_at: expiresAt });
    if (insertError) return jsonResponse({ error: insertError.message }, CORS_ORIGIN_HEADERS, 500);

    return jsonResponse({
      chatUrl: `https://t.me/${botUsername}?start=${token}`,
      groupUrl: `https://t.me/${botUsername}?startgroup=${token}`,
      expiresAt,
    }, CORS_ORIGIN_HEADERS);
  }

  if (body.action === "sendTest") {
    const { data: settings, error: settingsError } = await userClient
      .from("notification_settings")
      .select("telegram_chat_id, locale")
      .eq("user_id", user.id)
      .maybeSingle();
    if (settingsError) return jsonResponse({ error: settingsError.message }, CORS_ORIGIN_HEADERS, 500);
    if (!settings?.telegram_chat_id) return jsonResponse({ error: "not_connected" }, CORS_ORIGIN_HEADERS, 409);

    const texts = getTelegramLinkTexts(getTelegramLinkLocale(settings.locale));
    const sent = await sendTelegramText(botToken, settings.telegram_chat_id, texts.testMessage);
    if (!sent) return jsonResponse({ error: "telegram_error" }, CORS_ORIGIN_HEADERS, 502);
    return jsonResponse({ sent: true }, CORS_ORIGIN_HEADERS);
  }

  return jsonResponse({ error: "Unknown action" }, CORS_ORIGIN_HEADERS, 400);
});
