import { useCallback, useState } from "react";
import { usePolling } from "@/hooks/usePolling";
import { createTelegramLink } from "@/services/telegramService";
import { fetchSettings } from "@/services/userSettingsService";

/** How often Settings asks whether Telegram has linked the chat yet. */
const LINK_CHECK_INTERVAL_MS = 3000;

/** Where to send the alerts: a private chat with the bot, or a group the person picks. */
export type TelegramChatKind = "chat" | "group";

/** The link Settings opened, while it waits for the person to press Start in Telegram. */
export interface OpenedTelegramLink {
  url: string;
  expiresAt: string;
}

interface Options {
  /** Called with the chat id once Telegram has linked a chat to the account. */
  onLinked: (chatId: string) => void;
}

/**
 * Links a Telegram chat in one press: it asks the server for a link to the bot, opens it in a new
 * tab, then checks every few seconds until the bot has stored the chat or the link has expired.
 */
export function useTelegramLinking({ onLinked }: Options) {
  const [openedLink, setOpenedLink] = useState<OpenedTelegramLink | null>(null);
  const [isCreatingLink, setIsCreatingLink] = useState(false);
  const [hasLinkFailed, setHasLinkFailed] = useState(false);
  const [hasLinkExpired, setHasLinkExpired] = useState(false);

  const startLinking = useCallback(async (chatKind: TelegramChatKind) => {
    // The tab opens during the click, before the link exists, so the browser does not block it.
    const telegramTab = window.open("", "_blank");
    setIsCreatingLink(true);
    setHasLinkFailed(false);
    setHasLinkExpired(false);
    try {
      const link = await createTelegramLink();
      const url = chatKind === "group" ? link.groupUrl : link.chatUrl;
      if (telegramTab) telegramTab.location.href = url;
      setOpenedLink({ url, expiresAt: link.expiresAt });
    } catch (err) {
      console.error("Failed to create a Telegram link:", err);
      telegramTab?.close();
      setHasLinkFailed(true);
    } finally {
      setIsCreatingLink(false);
    }
  }, []);

  const cancelLinking = useCallback(() => setOpenedLink(null), []);

  usePolling({
    isEnabled: openedLink !== null,
    intervalMs: LINK_CHECK_INTERVAL_MS,
    poll: async () => {
      if (!openedLink) return "stop";
      if (Date.now() > Date.parse(openedLink.expiresAt)) {
        setOpenedLink(null);
        setHasLinkExpired(true);
        return "stop";
      }
      try {
        const settings = await fetchSettings();
        if (!settings?.telegramChatId) return "continue";
        setOpenedLink(null);
        onLinked(settings.telegramChatId);
        return "stop";
      } catch (err) {
        console.error("Failed to check the Telegram link:", err);
        return "continue";
      }
    },
  });

  return { openedLink, isCreatingLink, hasLinkFailed, hasLinkExpired, startLinking, cancelLinking };
}
