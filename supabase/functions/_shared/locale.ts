// Decides which language a function writes in for an account.

/** Names a language the functions write in. */
export type AccountLocale = "it" | "en";

/**
 * Picks the language for an account locale or a Telegram language code such as "en-GB". Anything
 * that is not English gets Italian, the database's default for notification_settings.locale.
 */
export function getAccountLocale(value: string | null | undefined): AccountLocale {
  return value?.toLowerCase().startsWith("en") ? "en" : "it";
}
