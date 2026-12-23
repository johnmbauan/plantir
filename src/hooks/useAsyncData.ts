import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Names where a load stands.
 * - `idle`: loading is turned off, so there is no data.
 * - `loading`: a load runs and there is no data to show yet.
 * - `ready`: there is data to show, even if a newer load is still running.
 * - `failed`: the load failed and there is no data to show.
 */
export type AsyncDataStatus = "idle" | "loading" | "ready" | "failed";

/** Holds the options of useAsyncData. */
export interface AsyncDataOptions {
  /** Whether to load at all. While it is false the hook holds no data. Defaults to true. */
  isEnabled?: boolean;
  /**
   * Whether the data on screen stays there while newer data loads and after a newer load fails.
   * Defaults to false, which shows nothing until the new data arrives.
   */
  keepsDataWhileLoading?: boolean;
  /**
   * Loads again whenever this value changes, as a change of `load` does. Use it for something that
   * makes the data outdated without being needed to load it, such as the time of the latest reading.
   */
  reloadKey?: unknown;
}

/** Holds the data a load gave, where the load stands, and ways to load again or change the data. */
export interface AsyncData<Data> {
  data: Data | undefined;
  status: AsyncDataStatus;
  /** Tells whether a load is running, also while older data is shown. */
  isLoading: boolean;
  /** Holds what the latest load failed with, or undefined when it did not fail. */
  error: unknown;
  /** Loads the data again. The promise settles once that load has. */
  reload: () => Promise<void>;
  /** Replaces the data on screen, for a change the app made itself. */
  setData: (update: (current: Data | undefined) => Data) => void;
}

/** Holds which load settled last and what to show after it. */
interface SettledLoad<Data> {
  load: () => Promise<Data>;
  reloadKey: unknown;
  attempt: number;
  /** Holds the answer of the load, or the data kept from before when it failed. */
  data: Data | undefined;
  hasFailed: boolean;
  error: unknown;
}

/** Tells whether a settled load is the one the hook asks for now. */
function isSettledLoadLatest<Data>(
  settled: SettledLoad<Data>,
  load: () => Promise<Data>,
  reloadKey: unknown,
  attempt: number,
): boolean {
  return settled.load === load && Object.is(settled.reloadKey, reloadKey) && settled.attempt === attempt;
}

/**
 * Loads data when the component appears and loads it again whenever `load` changes, so pass a
 * function made with useCallback whose dependencies say when to load again. An answer that
 * arrives after a newer load started is ignored.
 */
export function useAsyncData<Data>(
  load: () => Promise<Data>,
  { isEnabled = true, keepsDataWhileLoading = false, reloadKey }: AsyncDataOptions = {},
): AsyncData<Data> {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<SettledLoad<Data> | null>(null);
  const reloadWaitersRef = useRef<Array<() => void>>([]);

  useEffect(() => {
    if (!isEnabled) return;
    let isCurrent = true;
    const resolveReloadWaiters = () => {
      const waiters = reloadWaitersRef.current;
      reloadWaitersRef.current = [];
      for (const resolve of waiters) resolve();
    };
    load().then(
      (data) => {
        if (!isCurrent) return;
        setSettled({ load, reloadKey, attempt, data, hasFailed: false, error: undefined });
        resolveReloadWaiters();
      },
      (error: unknown) => {
        if (!isCurrent) return;
        setSettled((previous) => ({
          load,
          reloadKey,
          attempt,
          data: keepsDataWhileLoading ? previous?.data : undefined,
          hasFailed: true,
          error,
        }));
        resolveReloadWaiters();
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [load, reloadKey, attempt, isEnabled, keepsDataWhileLoading]);

  const reload = useCallback(() => {
    if (!isEnabled) return Promise.resolve();
    return new Promise<void>((resolve) => {
      reloadWaitersRef.current.push(resolve);
      setAttempt((current) => current + 1);
    });
  }, [isEnabled]);

  const setData = useCallback(
    (update: (current: Data | undefined) => Data) => {
      setSettled((previous) => {
        const isPreviousShown =
          previous !== null && (keepsDataWhileLoading || isSettledLoadLatest(previous, load, reloadKey, attempt));
        const current = isPreviousShown ? previous.data : undefined;
        return { load, reloadKey, attempt, data: update(current), hasFailed: false, error: undefined };
      });
    },
    [load, reloadKey, attempt, keepsDataWhileLoading],
  );

  if (!isEnabled) {
    return { data: undefined, status: "idle", isLoading: false, error: undefined, reload, setData };
  }

  if (settled !== null && isSettledLoadLatest(settled, load, reloadKey, attempt)) {
    const hasData = !settled.hasFailed || settled.data !== undefined;
    return {
      data: settled.data,
      status: hasData ? "ready" : "failed",
      isLoading: false,
      error: settled.hasFailed ? settled.error : undefined,
      reload,
      setData,
    };
  }

  const keptData = keepsDataWhileLoading ? settled?.data : undefined;
  return {
    data: keptData,
    status: keptData === undefined ? "loading" : "ready",
    isLoading: true,
    error: undefined,
    reload,
    setData,
  };
}
