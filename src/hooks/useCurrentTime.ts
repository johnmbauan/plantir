import { useEffect, useState } from "react";

/**
 * Returns the current time in milliseconds and updates it every `intervalMs`, so text such as
 * "4 seconds ago" or "1:12 left" keeps counting while the page is open.
 */
export function useCurrentTime(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(intervalId);
  }, [intervalMs]);

  return now;
}
