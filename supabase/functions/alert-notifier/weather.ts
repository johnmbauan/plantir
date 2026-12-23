// Reads the rain forecast for outdoor plants from Open-Meteo, so a watering alert can say that
// rain may do the watering.

import type { WateringRow } from "./types.ts";
import type { AccountLocale } from "../_shared/locale.ts";
import { getAlertText } from "./i18n.ts";

/** Holds whether rain is expected at one place today and tomorrow. */
export interface RainForecast {
  isRainForecastForToday: boolean;
  isRainForecastForTomorrow: boolean;
}

/** Open-Meteo WMO WW subset: drizzle/rain 51–67, rain showers 80–82, thunderstorms 95/96/99. */
function isRainWeatherCode(code: number): boolean {
  return (
    (code >= 51 && code <= 67)
    || (code >= 80 && code <= 82)
    || code === 95
    || code === 96
    || code === 99
  );
}

/** Gets the key that names one place in the forecast lookup. */
export function getCoordsKey(lat: number, lng: number): string {
  return `${lat},${lng}`;
}

/** Tells whether a forecast expects rain today or tomorrow. */
export function isRainForecast(forecast: RainForecast): boolean {
  return forecast.isRainForecastForToday || forecast.isRainForecastForTomorrow;
}

/** Fetches whether rain is expected today and tomorrow at a place, and logs a failed request as no rain. */
export async function fetchRainForecast(lat: number, lng: number): Promise<RainForecast> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lng));
  url.searchParams.set("daily", "weather_code");
  url.searchParams.set("forecast_days", "2");
  url.searchParams.set("timezone", "auto");

  const res = await fetch(url);
  if (!res.ok) {
    console.error("Open-Meteo forecast error:", res.status, await res.text());
    return { isRainForecastForToday: false, isRainForecastForTomorrow: false };
  }

  const json = await res.json() as { daily?: { weather_code?: number[] } };
  const codes = json.daily?.weather_code ?? [];
  return {
    isRainForecastForToday: codes[0] != null ? isRainWeatherCode(codes[0]) : false,
    isRainForecastForTomorrow: codes[1] != null ? isRainWeatherCode(codes[1]) : false,
  };
}

/** Builds the note that rain is expected, naming today, tomorrow or both. */
export function buildRainNote(forecast: RainForecast, locale: AccountLocale): string {
  if (forecast.isRainForecastForToday && forecast.isRainForecastForTomorrow) {
    return getAlertText(locale, "rainTodayTomorrow");
  }
  if (forecast.isRainForecastForToday) {
    return getAlertText(locale, "rainToday");
  }
  return getAlertText(locale, "rainTomorrow");
}

/**
 * Fetches rain forecasts for all distinct outdoor coordinates in the provided rows,
 * deduplicating concurrent requests for the same location.
 */
export async function fetchRainForecastsByCoords(
  rows: WateringRow[],
): Promise<Map<string, RainForecast>> {
  const cache = new Map<string, RainForecast>();
  const pending = new Map<string, Promise<RainForecast>>();

  for (const row of rows) {
    if (!row.isOutdoor || row.weatherLat == null || row.weatherLng == null) continue;
    const key = getCoordsKey(Number(row.weatherLat), Number(row.weatherLng));
    if (cache.has(key) || pending.has(key)) continue;
    pending.set(
      key,
      fetchRainForecast(Number(row.weatherLat), Number(row.weatherLng)).then((forecast) => {
        cache.set(key, forecast);
        return forecast;
      }),
    );
  }

  await Promise.allSettled(pending.values());
  return cache;
}
