// Shared by telegram-connect and telegram-webhook: how long a link code lasts, the bot's
// messages in each language, and sending a plain text message.

/** How long a link code made by telegram-connect can be used, in minutes. */
export const TELEGRAM_LINK_TTL_MINUTES = 15;

/** The languages the bot writes in. Accounts without a language get Italian, as alerts do. */
export type TelegramLinkLocale = "it" | "en";

/** The bot's messages about linking a chat, in one language. */
interface TelegramLinkTexts {
  connected: string;
  startWithoutCode: string;
  codeExpired: string;
  testMessage: string;
}

const TEXTS: Record<TelegramLinkLocale, TelegramLinkTexts> = {
  en: {
    connected: "Connected. Plantir will send your plant alerts to this chat.",
    startWithoutCode: "To link this chat, open Settings in Plantir and press Connect Telegram.",
    codeExpired: "This link has expired or was already used. Press Connect Telegram in Plantir's Settings again.",
    testMessage: "This is a test from Plantir. Plant alerts will arrive in this chat.",
  },
  it: {
    connected: "Collegato. Plantir invierà gli avvisi delle tue piante in questa chat.",
    startWithoutCode: "Per collegare questa chat, apri le Impostazioni di Plantir e premi Collega Telegram.",
    codeExpired: "Questo collegamento è scaduto o è già stato usato. Premi di nuovo Collega Telegram nelle Impostazioni di Plantir.",
    testMessage: "Questo è un messaggio di prova da Plantir. Gli avvisi delle piante arriveranno in questa chat.",
  },
};

/** Picks the bot's language from an account locale or a Telegram language code such as "it-IT". */
export function getTelegramLinkLocale(value: string | null | undefined): TelegramLinkLocale {
  return value?.toLowerCase().startsWith("en") ? "en" : "it";
}

/** Gets the bot's messages in one language. */
export function getTelegramLinkTexts(locale: TelegramLinkLocale): TelegramLinkTexts {
  return TEXTS[locale];
}

/** Sends a plain text message to a Telegram chat and says whether Telegram accepted it. */
export async function sendTelegramText(botToken: string, chatId: string, text: string): Promise<boolean> {
  const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text }),
  });
  const body = await response.json().catch(() => ({ ok: false }));
  if (!body.ok) console.error("Telegram sendMessage error:", body.description);
  return Boolean(body.ok);
}
