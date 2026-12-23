/** Holds a moment as the app gets it: a Date, milliseconds since 1970, or an ISO text. */
export type MomentInput = Date | number | string;

/** Tells whether a language code is Italian, the only language the app speaks besides English. */
function isItalian(language: string): boolean {
  return language.startsWith("it");
}

/** Gets the locale dates are written in. Both languages put the day first, as in "23 December". */
export function getDateLocale(language: string): string {
  return isItalian(language) ? "it-IT" : "en-GB";
}

/** Gets the locale times of day are written in. English keeps its 12-hour clock, as in "4:45 PM". */
export function getTimeLocale(language: string): string {
  return isItalian(language) ? "it-IT" : "en-US";
}

/** Holds how formatDayMonth writes the month, and in which time zone. */
interface DayMonthOptions {
  month?: "short" | "long";
  timeZone?: string;
}

/** Formats a day as its date and month, such as "23 Dec" in English or "23 dic" in Italian. */
export function formatDayMonth(
  moment: MomentInput,
  language: string,
  { month = "short", timeZone }: DayMonthOptions = {},
): string {
  return new Date(moment).toLocaleDateString(getDateLocale(language), { day: "numeric", month, timeZone });
}

/**
 * Formats a moment as its date, a comma, then its time of day, such as "23 Dec, 4:45 PM".
 * The date puts the day first and the time keeps each language's clock.
 */
export function formatDateAndTime(
  moment: MomentInput,
  language: string,
  dateOptions: Intl.DateTimeFormatOptions,
  timeOptions: Intl.DateTimeFormatOptions,
): string {
  const date = new Date(moment);
  const datePart = date.toLocaleDateString(getDateLocale(language), dateOptions);
  const timePart = date.toLocaleTimeString(getTimeLocale(language), timeOptions);
  return `${datePart}, ${timePart}`;
}
