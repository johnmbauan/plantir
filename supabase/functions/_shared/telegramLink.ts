// Shared by telegram-connect and telegram-webhook: how long a link code lasts and the bot's
// messages about linking a chat, in each language.

import type { AccountLocale } from "./locale.ts";

/** How long a link code made by telegram-connect can be used, in minutes. */
export const TELEGRAM_LINK_TTL_MINUTES = 15;

/** The bot's messages about linking a chat, in one language. */
interface TelegramLinkTexts {
  connected: string;
  startWithoutCode: string;
  codeExpired: string;
  testMessage: string;
}

const TEXTS: Record<AccountLocale, TelegramLinkTexts> = {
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

/** Gets the bot's messages in one language. */
export function getTelegramLinkTexts(locale: AccountLocale): TelegramLinkTexts {
  return TEXTS[locale];
}
