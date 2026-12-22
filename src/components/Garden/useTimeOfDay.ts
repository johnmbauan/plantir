import { useEffect, useState } from "react";
import { getTimeOfDay, type TimeOfDay } from "./gardenBackdrop";

/** Keeps the part of the day up to date, checking once a minute. */
export function useTimeOfDay(): TimeOfDay {
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(() => getTimeOfDay());

  useEffect(() => {
    const interval = window.setInterval(() => setTimeOfDay(getTimeOfDay()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  return timeOfDay;
}
