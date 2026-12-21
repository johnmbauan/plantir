import type { WeatherForecast } from "@/services/weatherService";

/** The day on which rain is due, as far as it can change what to do about a thirsty plant. */
export type RainDay = "today" | "tomorrow";

/** The first and last code of each kind of rain. The watering alerts use the same codes. */
const RAIN_CODE_RANGES = [
  [51, 67], // Drizzle and rain
  [80, 82], // Showers
  [95, 96], // Thunderstorm
  [99, 99], // Thunderstorm with hail
] as const;

function isRainCode(weatherCode: number): boolean {
  return RAIN_CODE_RANGES.some(([first, last]) => weatherCode >= first && weatherCode <= last);
}

/** Formats a day like the forecast does, for example 2026-12-21. */
function getIsoDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Tells whether rain is due today or tomorrow, today first. Returns null when it stays dry or is unknown. */
export function getRainDay(forecast: WeatherForecast | null, now: Date = new Date()): RainDay | null {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const isRainDueOn = (day: Date) =>
    (forecast ?? []).some(({ date, weatherCode }) => date === getIsoDay(day) && isRainCode(weatherCode));

  if (isRainDueOn(now)) return "today";
  return isRainDueOn(tomorrow) ? "tomorrow" : null;
}
