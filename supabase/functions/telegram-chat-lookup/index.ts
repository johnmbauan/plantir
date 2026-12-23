// Edge function called by Settings to check a Telegram chat id that the user typed, and to show
// whose chat it is before saving it.

import { findSignedInCaller } from "../_shared/auth.ts";
import {
  buildErrorResponse,
  CORS_HEADERS,
  HttpError,
  jsonResponse,
  optionsResponse,
  readJsonBody,
  readRequiredEnv,
} from "../_shared/http.ts";
import { callTelegramBotApi, type TelegramBotApiAnswer } from "../_shared/telegramBot.ts";

/** Holds what the app shows about a chat. */
interface TelegramChatResult {
  type: "private" | "group" | "supergroup" | "channel";
  title?: string;
  firstName?: string;
  lastName?: string;
  username?: string;
}

/** Holds the fields of a Telegram chat that this function reads. */
interface TelegramChat {
  type: string;
  title?: string;
  first_name?: string;
  last_name?: string;
  username?: string;
}

/** Gives the error code the app shows for a chat id Telegram refused. */
function getLookupErrorCode(chatId: string, answer: TelegramBotApiAnswer<TelegramChat>): string {
  const errorCode = answer.error_code ?? 0;
  const description = (answer.description ?? "").toLowerCase();
  if (errorCode === 400 && description.includes("chat not found")) {
    return chatId.startsWith("-") ? "bot_not_in_chat" : "chat_not_found";
  }
  if (errorCode === 403 || description.includes("bot was kicked") || description.includes("forbidden")) {
    return "bot_not_in_chat";
  }
  return "telegram_error";
}

/** Builds what the app shows about a chat from Telegram's description of it. */
function buildChatResult(chat: TelegramChat): TelegramChatResult {
  const result: TelegramChatResult = { type: chat.type as TelegramChatResult["type"] };
  if (chat.title) result.title = chat.title;
  if (chat.first_name) result.firstName = chat.first_name;
  if (chat.last_name) result.lastName = chat.last_name;
  if (chat.username) result.username = chat.username;
  return result;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return optionsResponse(req, CORS_HEADERS);
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, CORS_HEADERS, 405);

  try {
    const botToken = readRequiredEnv("TELEGRAM_BOT_TOKEN");
    await findSignedInCaller(req);
    const body = await readJsonBody<{ chatId?: unknown }>(req);

    const chatId = typeof body.chatId === "string" ? body.chatId.trim() : "";
    if (!chatId || !/^-?\d+$/.test(chatId)) throw new HttpError(400, "invalid_chat_id");

    const answer = await callTelegramBotApi<TelegramChat>(botToken, "getChat", { chat_id: chatId });
    if (!answer.ok || !answer.result) {
      // Answer 200 so the app reads the code from the body like any other result.
      return jsonResponse({ error: getLookupErrorCode(chatId, answer) }, CORS_HEADERS);
    }
    return jsonResponse(buildChatResult(answer.result), CORS_HEADERS);
  } catch (error) {
    return buildErrorResponse(error, "telegram-chat-lookup", CORS_HEADERS);
  }
});
