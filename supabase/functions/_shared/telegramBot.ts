// Holds the calls the functions make to the Telegram Bot API.

/** Holds Telegram's answer to a Bot API call. */
export interface TelegramBotApiAnswer<T> {
  ok: boolean;
  result?: T;
  error_code?: number;
  description?: string;
}

/**
 * Calls one Bot API method with JSON parameters and returns Telegram's answer. An answer that is
 * not JSON counts as a refusal, so callers only need to check `ok`.
 */
export async function callTelegramBotApi<T>(
  botToken: string,
  method: string,
  params: Record<string, unknown>,
): Promise<TelegramBotApiAnswer<T>> {
  const response = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  return await response.json().catch(() => ({ ok: false })) as TelegramBotApiAnswer<T>;
}

/** Sends a plain text message to a chat, logs a refusal, and says whether Telegram accepted it. */
export async function sendTelegramText(botToken: string, chatId: string, text: string): Promise<boolean> {
  const answer = await callTelegramBotApi(botToken, "sendMessage", { chat_id: chatId, text });
  if (!answer.ok) console.error("Telegram sendMessage error:", answer.description);
  return answer.ok;
}

/** Sends a photo with a caption to a chat, logs a refusal, and says whether Telegram accepted it. */
export async function sendTelegramPhoto(
  botToken: string,
  chatId: string,
  photoUrl: string,
  caption: string,
): Promise<boolean> {
  const answer = await callTelegramBotApi(botToken, "sendPhoto", { chat_id: chatId, photo: photoUrl, caption });
  if (!answer.ok) console.error("Telegram sendPhoto error:", answer.description);
  return answer.ok;
}
