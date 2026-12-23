// Edge function that Telegram calls with every message the Plantir bot receives.
// When someone presses Start on a link from Settings, the message is "/start <code>": this
// function finds the account that made the code, stores the chat's id as that account's
// Telegram chat, marks the code used and replies in the chat.
//
// Telegram must be told to call this function once, with the secret it then sends back in the
// X-Telegram-Bot-Api-Secret-Token header (see docs/roadmap/ui-ux-plan.md, step 7).
// It always answers 200 to a request with the right secret, so Telegram does not resend a message.

import { createClient } from "@supabase/supabase-js";
import { getAccountLocale } from "../_shared/locale.ts";
import { sendTelegramText } from "../_shared/telegramBot.ts";
import { getTelegramLinkTexts } from "../_shared/telegramLink.ts";

/** The parts of a Telegram update this function reads. */
interface TelegramUpdate {
  message?: {
    text?: string;
    chat?: { id?: number };
    from?: { language_code?: string };
  };
}

/** Matches "/start", "/start@PlantirBot" and either followed by a code. */
const START_COMMAND = /^\/start(?:@\w+)?(?:\s+(\S+))?\s*$/;

function okResponse(): Response {
  return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
  const webhookSecret = Deno.env.get("TELEGRAM_WEBHOOK_SECRET");
  if (!supabaseUrl || !serviceRoleKey || !botToken || !webhookSecret) {
    return new Response("Missing environment variables", { status: 500 });
  }
  if (req.headers.get("X-Telegram-Bot-Api-Secret-Token") !== webhookSecret) {
    return new Response("Unauthorized", { status: 401 });
  }

  let update: TelegramUpdate;
  try {
    update = await req.json();
  } catch {
    return okResponse();
  }

  const message = update.message;
  const chatId = message?.chat?.id;
  const startCommand = message?.text?.trim().match(START_COMMAND);
  if (!startCommand || chatId === undefined) return okResponse();

  const senderLocale = getAccountLocale(message?.from?.language_code);
  const linkToken = startCommand[1];
  if (!linkToken) {
    await sendTelegramText(botToken, String(chatId), getTelegramLinkTexts(senderLocale).startWithoutCode);
    return okResponse();
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey);
  // One statement claims the code, so two presses of Start can't both use it.
  const { data: claimedToken, error: claimError } = await adminClient
    .from("telegram_link_tokens")
    .update({ used_at: new Date().toISOString() })
    .eq("token", linkToken)
    .is("used_at", null)
    .gt("expires_at", new Date().toISOString())
    .select("user_id")
    .maybeSingle();
  if (claimError) {
    console.error("Failed to claim Telegram link code:", claimError.message);
    return okResponse();
  }
  if (!claimedToken) {
    await sendTelegramText(botToken, String(chatId), getTelegramLinkTexts(senderLocale).codeExpired);
    return okResponse();
  }

  const { data: settings, error: settingsError } = await adminClient
    .from("notification_settings")
    .upsert(
      { user_id: claimedToken.user_id, telegram_chat_id: String(chatId), updatedAt: new Date().toISOString() },
      { onConflict: "user_id" },
    )
    .select("locale")
    .single();
  if (settingsError) {
    console.error("Failed to store the linked Telegram chat:", settingsError.message);
    return okResponse();
  }

  const accountLocale = getAccountLocale(settings?.locale ?? message?.from?.language_code);
  await sendTelegramText(botToken, String(chatId), getTelegramLinkTexts(accountLocale).connected);
  return okResponse();
});
