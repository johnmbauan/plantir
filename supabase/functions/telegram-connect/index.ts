// Edge function called by the Settings page to connect Telegram in one press.
// It answers two actions, sent as { action } in the body:
// - "createLink" makes a one-time code and returns links that open the bot with it, for a
//   private chat or for a group. Pressing Start sends the code to telegram-webhook.
// - "sendTest" sends a test message to the chat already linked to the account.

import type { SupabaseClient } from "@supabase/supabase-js";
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
import { getAccountLocale } from "../_shared/locale.ts";
import { callTelegramBotApi, sendTelegramText } from "../_shared/telegramBot.ts";
import { getTelegramLinkTexts, TELEGRAM_LINK_TTL_MINUTES } from "../_shared/telegramLink.ts";

/** Asks Telegram for the bot's username, which the links to the bot need. */
async function findBotUsername(botToken: string): Promise<string | null> {
  const answer = await callTelegramBotApi<{ username?: unknown }>(botToken, "getMe", {});
  return answer.ok && typeof answer.result?.username === "string" ? answer.result.username : null;
}

/** Makes a code that Telegram accepts as a start parameter: 32 letters and digits. */
function createLinkToken(): string {
  return crypto.randomUUID().replace(/-/g, "");
}

/** Stores a one-time link code for the caller and returns the links that open the bot with it. */
async function createTelegramLink(
  botToken: string,
  admin: SupabaseClient,
  { user }: SignedInCaller,
): Promise<Response> {
  const botUsername = await findBotUsername(botToken);
  if (!botUsername) throw new HttpError(502, "telegram_error");

  const token = createLinkToken();
  const expiresAt = new Date(Date.now() + TELEGRAM_LINK_TTL_MINUTES * 60 * 1000).toISOString();
  const { error: insertError } = await admin
    .from("telegram_link_tokens")
    .insert({ token, user_id: user.id, expires_at: expiresAt });
  if (insertError) throw insertError;

  return jsonResponse({
    chatUrl: `https://t.me/${botUsername}?start=${token}`,
    groupUrl: `https://t.me/${botUsername}?startgroup=${token}`,
    expiresAt,
  }, CORS_HEADERS);
}

/** Sends a test message to the chat linked to the caller's account. */
async function sendTestMessage(botToken: string, { user, userClient }: SignedInCaller): Promise<Response> {
  const { data: settings, error: settingsError } = await userClient
    .from("notification_settings")
    .select("telegram_chat_id, locale")
    .eq("user_id", user.id)
    .maybeSingle();
  if (settingsError) throw settingsError;
  if (!settings?.telegram_chat_id) throw new HttpError(409, "not_connected");

  const texts = getTelegramLinkTexts(getAccountLocale(settings.locale));
  const sent = await sendTelegramText(botToken, settings.telegram_chat_id, texts.testMessage);
  if (!sent) throw new HttpError(502, "telegram_error");
  return jsonResponse({ sent: true }, CORS_HEADERS);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return optionsResponse(req, CORS_HEADERS);
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, CORS_HEADERS, 405);

  try {
    const botToken = readRequiredEnv("TELEGRAM_BOT_TOKEN");
    const admin = createServiceRoleClient();
    const caller = await findSignedInCaller(req);
    const body = await readJsonBody<{ action?: unknown }>(req);
    if (body.action === "createLink") return await createTelegramLink(botToken, admin, caller);
    if (body.action === "sendTest") return await sendTestMessage(botToken, caller);
    throw new HttpError(400, "Unknown action");
  } catch (error) {
    return buildErrorResponse(error, "telegram-connect", CORS_HEADERS);
  }
});
