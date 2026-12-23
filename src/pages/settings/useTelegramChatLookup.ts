import { useCallback } from "react";
import { useDebouncedValue } from "@mantine/hooks";
import { useAsyncData } from "@/hooks/useAsyncData";
import { lookupTelegramChat, type TelegramChatInfo, type TelegramLookupErrorCode } from "@/services/telegramService";

/** How long typing must pause before the chat id is looked up. */
const LOOKUP_DELAY_MS = 600;

/** Holds where the lookup of the typed chat id stands and what it found. */
interface LookupState {
  status: "idle" | "loading" | "success" | "error";
  info?: TelegramChatInfo;
  errorCode?: TelegramLookupErrorCode;
}

/** Holds what one lookup found, and for which chat id. */
interface LookupResult {
  chatId: string;
  info?: TelegramChatInfo;
  errorCode?: TelegramLookupErrorCode;
}

/**
 * Looks up the Telegram chat the person types, once typing pauses, so Settings can show whose
 * chat it is. The status is loading while the shown answer is for an older chat id.
 */
export function useTelegramChatLookup(chatId: string): LookupState {
  const trimmed = chatId.trim();
  const [chatIdToLookUp] = useDebouncedValue(trimmed, LOOKUP_DELAY_MS);

  const lookUpChat = useCallback(async (): Promise<LookupResult> => {
    try {
      return { chatId: chatIdToLookUp, info: await lookupTelegramChat(chatIdToLookUp) };
    } catch (err) {
      const code = (err as { code?: TelegramLookupErrorCode }).code ?? "unknown";
      return { chatId: chatIdToLookUp, errorCode: code };
    }
  }, [chatIdToLookUp]);
  const { data: result } = useAsyncData(lookUpChat, { isEnabled: chatIdToLookUp !== "" });

  if (!trimmed) return { status: "idle" };
  if (result?.chatId !== trimmed) return { status: "loading" };
  if (result.errorCode) return { status: "error", errorCode: result.errorCode };
  return { status: "success", info: result.info };
}
