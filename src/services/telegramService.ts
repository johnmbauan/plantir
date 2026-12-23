import supabase from "@/supabase";
import { invokeEdgeFunction } from "@/services/edgeFunctionClient";
import { recordClientEventAndToastUnlocks } from "@/services/achievementService";
import { readSignedInUser } from "@/utils/readSignedInUser";

/** Holds what Telegram tells about a chat, so Settings can show where alerts will go. */
export interface TelegramChatInfo {
  type: "private" | "group" | "supergroup" | "channel";
  title?: string;
  firstName?: string;
  lastName?: string;
  username?: string;
}

/** Lists the reasons the chat lookup gives when Telegram refuses a chat id. */
const TELEGRAM_LOOKUP_ERROR_CODES = ["invalid_chat_id", "chat_not_found", "bot_not_in_chat", "telegram_error"] as const;

/** Names why a chat lookup failed; `unknown` covers every other failure, such as the network. */
export type TelegramLookupErrorCode = (typeof TELEGRAM_LOOKUP_ERROR_CODES)[number] | "unknown";

/** Gets the lookup error code a failed call carries, or `unknown` when it carries another one. */
function getTelegramLookupErrorCode(error: unknown): TelegramLookupErrorCode {
  const code = (error as { code?: unknown } | null)?.code;
  return (TELEGRAM_LOOKUP_ERROR_CODES as readonly unknown[]).includes(code)
    ? (code as TelegramLookupErrorCode)
    : "unknown";
}

/**
 * Asks Telegram, through the bot, what a chat id points to. A refused lookup throws an error whose
 * message and `code` say why.
 */
export async function lookupTelegramChat(chatId: string): Promise<TelegramChatInfo> {
  try {
    return await invokeEdgeFunction<TelegramChatInfo>("telegram-chat-lookup", { chatId });
  } catch (error) {
    const code = getTelegramLookupErrorCode(error);
    throw Object.assign(new Error(code), { code });
  }
}

/** Saves the Telegram chat that alerts go to; an empty chat id disconnects Telegram. */
export async function saveTelegramChatId(chatId: string): Promise<void> {
  const user = await readSignedInUser();

  const { error } = await supabase
    .from("notification_settings")
    .upsert(
      { user_id: user.id, telegram_chat_id: chatId, updatedAt: new Date().toISOString() },
      { onConflict: "user_id" },
    );

  if (error) throw error;
  if (chatId) await recordClientEventAndToastUnlocks("notification_settings_saved");
}

/** Holds the links that open the Plantir bot with a one-time code for this account. */
export interface TelegramLink {
  /** Opens a private chat with the bot. */
  chatUrl: string;
  /** Lets the person pick a group and adds the bot to it. */
  groupUrl: string;
  /** When the code stops working, as an ISO time. */
  expiresAt: string;
}

/** Asks the server for a one-time code and the links that open the bot with it. */
export async function createTelegramLink(): Promise<TelegramLink> {
  return invokeEdgeFunction<TelegramLink>("telegram-connect", { action: "createLink" });
}

/** Asks the bot to send a test message to the linked chat. */
export async function sendTelegramTestMessage(): Promise<void> {
  await invokeEdgeFunction("telegram-connect", { action: "sendTest" });
}
