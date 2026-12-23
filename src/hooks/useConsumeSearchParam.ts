import { useCallback, useEffect, useEffectEvent } from "react";
import { useSearchParams } from "react-router-dom";

/** Holds the options of useConsumeSearchParam. */
export interface ConsumeSearchParamOptions {
  /** Whether the page can act on the parameter yet, such as once its data has loaded. Defaults to true. */
  isReady?: boolean;
}

/**
 * Removes one search parameter from the address and keeps the rest, without adding a history entry.
 * Use it for a parameter that stays until the person does something, such as closing a form.
 */
export function useRemoveSearchParam(): (name: string) => void {
  const [, setSearchParams] = useSearchParams();
  return useCallback(
    (name: string) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          next.delete(name);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );
}

/**
 * Acts once on a search parameter that a link put in the address, then removes it, so a reload
 * does not act again. `onValue` runs with the value once the page is ready; it returns false to
 * leave the parameter for later, such as when the thing it names has not loaded yet.
 */
export function useConsumeSearchParam(
  name: string,
  onValue: (value: string) => boolean | void,
  { isReady = true }: ConsumeSearchParamOptions = {},
): void {
  const [searchParams] = useSearchParams();
  const removeSearchParam = useRemoveSearchParam();
  const value = searchParams.get(name);
  const actOnValue = useEffectEvent(onValue);

  useEffect(() => {
    if (value === null || !isReady) return;
    if (actOnValue(value) === false) return;
    removeSearchParam(name);
  }, [name, value, isReady, removeSearchParam]);
}
