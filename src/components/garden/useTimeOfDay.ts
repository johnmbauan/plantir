import { useCurrentTime } from "@/hooks/useCurrentTime";
import { getTimeOfDay, type TimeOfDay } from "./gardenBackdrop";

/** How often the garden checks whether the part of the day has changed. */
const TIME_OF_DAY_CHECK_MS = 60_000;

/** Keeps the part of the day up to date, checking once a minute. */
export function useTimeOfDay(): TimeOfDay {
  return getTimeOfDay(new Date(useCurrentTime(TIME_OF_DAY_CHECK_MS)));
}
