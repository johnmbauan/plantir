import { formatDateAndTime, getTimeLocale } from "@/i18n/dateLocale";
import type { Translate } from "@/i18n/translate";

/** Tells whether two moments fall on the same calendar day. */
function isSameDay(left: Date, right: Date): boolean {
  return left.getFullYear() === right.getFullYear()
    && left.getMonth() === right.getMonth()
    && left.getDate() === right.getDate();
}

/** Says when the explorers come back: today or tomorrow at a time, or later on a date at a time. */
export function formatReturnLabel(iso: string, language: string, t: Translate): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString(getTimeLocale(language), { hour: "2-digit", minute: "2-digit" });
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  if (isSameDay(date, today)) return t("garden.returnsToday", { time });
  if (isSameDay(date, tomorrow)) return t("garden.returnsTomorrow", { time });
  return t("garden.returnsAt", {
    time: formatDateAndTime(date, language, { day: "numeric", month: "short" }, { hour: "2-digit", minute: "2-digit" }),
  });
}
