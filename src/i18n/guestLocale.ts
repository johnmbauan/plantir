export const GUEST_LOCALE_STORAGE_KEY = "plantir-locale";

export type GuestLocale = "it" | "en";

/**
 * Finds the first language the browser prefers that Plantir speaks.
 * Returns English when it speaks none of them.
 */
function findBrowserLocale(): GuestLocale {
  for (const language of navigator.languages) {
    if (/^it\b/i.test(language)) return "it";
    if (/^en\b/i.test(language)) return "en";
  }
  return "en";
}

/**
 * Reads the language to use before the account settings are known. It is the one last used on this
 * device or, on a first visit, the one the browser prefers.
 */
export function readGuestLocale(): GuestLocale {
  try {
    const stored = localStorage.getItem(GUEST_LOCALE_STORAGE_KEY);
    if (stored === "en" || stored === "it") return stored;
  } catch {
    // private mode or unavailable storage
  }
  return findBrowserLocale();
}

export function writeGuestLocale(locale: GuestLocale): void {
  try {
    localStorage.setItem(GUEST_LOCALE_STORAGE_KEY, locale);
  } catch {
    // private mode or unavailable storage
  }
}
