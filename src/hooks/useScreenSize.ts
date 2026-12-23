import { useMediaQuery } from "@mantine/hooks";

/** Holds the widest screen that counts as a phone, just below Mantine's `sm` breakpoint. */
export const PHONE_MAX_WIDTH = "47.99em";

/** Holds the narrowest screen that counts as wide, Mantine's `md` breakpoint. */
export const WIDE_SCREEN_MIN_WIDTH = "62em";

/** Tells whether the screen is as narrow as a phone, where dialogs fill the screen. */
export function useIsPhone(): boolean {
  return useMediaQuery(`(max-width: ${PHONE_MAX_WIDTH})`);
}

/** Tells whether the screen is wide enough to plan an expedition beside the garden and draw the garden larger. */
export function useIsWideScreen(): boolean {
  return useMediaQuery(`(min-width: ${WIDE_SCREEN_MIN_WIDTH})`);
}
