import { useEffect, useEffectEvent } from "react";

/** Tells usePolling whether to ask again after this time. */
export type PollOutcome = "continue" | "stop";

/** Holds how often to ask, for how long, and what to do each time. */
export interface PollingOptions {
  /** Whether to poll at all. Turning it off stops the polling; turning it on starts it over. */
  isEnabled: boolean;
  /** How long to wait before each poll, in milliseconds. The wait starts once the previous poll has finished. */
  intervalMs: number;
  /** How long to keep polling, in milliseconds, before giving up and calling onTimeout. */
  timeoutMs?: number;
  /** Asks once. It returns "stop" when there is no need to ask again. */
  poll: () => Promise<PollOutcome>;
  /** Runs once polling gives up after timeoutMs. */
  onTimeout?: () => void;
  /** Starts the polling over, with a new timeout, whenever this value changes. */
  restartKey?: unknown;
}

/**
 * Asks something again and again until it is no longer needed. Each poll waits for the previous one
 * to finish, so two polls never run at the same time. The latest `poll` and `onTimeout` are used
 * without starting over. A poll that throws is logged and polling goes on.
 */
export function usePolling({ isEnabled, intervalMs, timeoutMs, poll, onTimeout, restartKey }: PollingOptions): void {
  const pollOnce = useEffectEvent(poll);
  const giveUp = useEffectEvent(() => onTimeout?.());

  useEffect(() => {
    if (!isEnabled) return;
    const startedAt = Date.now();
    let isStopped = false;
    let timerId: number | undefined;

    const runPoll = async () => {
      if (timeoutMs !== undefined && Date.now() - startedAt > timeoutMs) {
        giveUp();
        return;
      }
      let outcome: PollOutcome = "continue";
      try {
        outcome = await pollOnce();
      } catch (error) {
        console.error("A poll failed:", error);
      }
      if (!isStopped && outcome === "continue") scheduleNextPoll();
    };
    const scheduleNextPoll = () => {
      timerId = window.setTimeout(() => void runPoll(), intervalMs);
    };

    scheduleNextPoll();
    return () => {
      isStopped = true;
      window.clearTimeout(timerId);
    };
  }, [isEnabled, intervalMs, timeoutMs, restartKey]);
}
