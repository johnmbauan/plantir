import type { SupabaseClient } from "@supabase/supabase-js";
import { getAccountLocale } from "../_shared/locale.ts";
import { broadcastToUser } from "../_shared/realtimeBroadcast.ts";
import { sendResendEmail } from "../_shared/resend.ts";
import { sendTelegramText } from "../_shared/telegramBot.ts";

export async function persistReturnNotification(
  admin: SupabaseClient,
  userId: string,
  expeditionId: string,
  destinationId: string,
): Promise<void> {
  const row = {
    user_id: userId,
    type: "expedition_returned",
    title: "Explorers returned",
    body: "Your explorers returned with something unusual.",
    payload: { expeditionId, destinationId },
  };

  const { data, error } = await admin
    .from("notifications")
    .insert(row)
    .select("id, type, title, body, payload, created_at")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") return;
    console.error("Failed to insert expedition return notification:", error.message);
    return;
  }
  if (data) await broadcastToUser(userId, "notification_created", data);
}

export async function persistBondLevelNotification(
  admin: SupabaseClient,
  userId: string,
  achievementKey: string,
  bondLevel: number,
): Promise<void> {
  const { data, error } = await admin
    .from("notifications")
    .insert({
      user_id: userId,
      type: "bond_level",
      title: "Bond grew",
      body: "A new memory is waiting in their profile.",
      payload: { achievementKey, bondLevel },
    })
    .select("id, type, title, body, payload, created_at")
    .maybeSingle();

  if (error) {
    console.error("Failed to insert bond notification:", error.message);
    return;
  }
  if (data) await broadcastToUser(userId, "notification_created", data);
}

/** Holds the "explorers returned" notice in one language. */
const RETURN_NOTICE_TEXTS = {
  en: { subject: "Explorers returned", body: "Your explorers returned with something unusual." },
  it: { subject: "Tornati dalla missione", body: "Sono tornati e hanno portato qualcosa di curioso." },
};

/** Sends the notice by email when Resend is set up, and logs a refusal instead of throwing. */
async function sendReturnNoticeEmail(to: string, subject: string, body: string): Promise<void> {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("RESEND_FROM");
  if (!apiKey || !from) return;
  try {
    await sendResendEmail(apiKey, { from, to, subject, text: body, html: `<p>${body}</p>` });
  } catch (error) {
    console.error("Resend expedition email failed:", error instanceof Error ? error.message : error);
  }
}

/**
 * Tells the user outside the app that their explorers returned: on Telegram when a chat is
 * linked, and by email when they turned email notifications on. Users who turned expedition
 * notifications off get nothing.
 */
export async function sendExternalReturnNotice(
  admin: SupabaseClient,
  userId: string,
): Promise<void> {
  const { data: settings } = await admin
    .from("notification_settings")
    .select("expedition_notifications_enabled, telegram_chat_id, email_notifications_enabled, locale")
    .eq("user_id", userId)
    .maybeSingle();

  if (!settings?.expedition_notifications_enabled) return;

  const texts = RETURN_NOTICE_TEXTS[getAccountLocale(settings.locale)];
  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
  if (settings.telegram_chat_id && botToken) {
    await sendTelegramText(botToken, String(settings.telegram_chat_id), texts.body);
  }

  const { data: user } = await admin.auth.admin.getUserById(userId);
  const email = user.user?.email;
  if (email && settings.email_notifications_enabled) {
    await sendReturnNoticeEmail(email, texts.subject, texts.body);
  }
}
