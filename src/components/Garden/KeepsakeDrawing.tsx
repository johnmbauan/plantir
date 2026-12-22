import type { ReactNode } from "react";

/** Holds the line drawing of each keepsake a team can bring home, by its discovery id. */
const KEEPSAKE_SHAPES: Record<string, ReactNode> = {
  first_outing_journal: (
    <>
      <path d="M14 8h14l8 8v24a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2z" />
      <path d="M28 8v8h8" fill="none" />
      <path d="M17 23h14M17 28h14M17 33h9" fill="none" />
    </>
  ),
  first_outing_pebble: (
    <>
      <path d="M9 30c0-8 7-15 16-15s14 6 14 12-6 12-15 12S9 36 9 30z" />
      <path d="M18 23c2-2 5-3 8-3" fill="none" />
    </>
  ),
  moss_lane_map: (
    <>
      <path d="M10 38C10 22 22 10 39 9c1 17-11 29-27 29z" />
      <path d="M13 35L33 15" fill="none" />
      <path d="M18 30c2 1 5 0 7-2M23 25c2 1 4 0 6-2" fill="none" />
    </>
  ),
  moss_lane_dew: (
    <>
      <path d="M24 7c6 9 11 15 11 22a11 11 0 0 1-22 0c0-7 5-13 11-22z" />
      <path d="M18 30a6 6 0 0 0 5 6" fill="none" />
    </>
  ),
  moss_lane_keepsake: (
    <>
      <path d="M24 21c-4-6-12-9-14-5s4 9 14 5z" />
      <path d="M24 21c4-6 12-9 14-5s-4 9-14 5z" />
      <path d="M22 23l-6 15 4-1 3 3 1-16" />
      <path d="M26 23l6 15-4-1-3 3-1-16" />
      <circle cx="24" cy="21.5" r="2.5" />
    </>
  ),
  seed_hollow_seed: (
    <>
      <path d="M26 8c7 7 10 14 9 21a11 11 0 0 1-22-1c0-8 5-14 13-20z" />
      <path d="M26 12c-2 8-3 17-1 26" fill="none" />
    </>
  ),
  seed_hollow_root: (
    <>
      <path d="M11 14h26" fill="none" />
      <path d="M24 8v12c0 6-4 9-9 12-2 2-3 4-3 7" fill="none" />
      <path d="M24 20c0 7 3 11 8 14 2 1 4 3 4 6" fill="none" />
      <path d="M24 25c-1 6 0 10-2 15" fill="none" />
    </>
  ),
  seed_hollow_keepsake: (
    <>
      <circle cx="24" cy="10" r="3" fill="none" />
      <path d="M24 13v3" fill="none" />
      <circle cx="24" cy="28" r="12" />
      <circle cx="24" cy="28" r="4" fill="var(--surface)" />
      <path d="M15 25a9.5 9.5 0 0 1 6-6.5" fill="none" />
    </>
  ),
};

/** Holds the drawing shown for a keepsake this version of the app does not know. */
const UNKNOWN_KEEPSAKE_SHAPE = <path d="M24 9l4 11 11 4-11 4-4 11-4-11-11-4 11-4z" />;

/** Holds which keepsake to draw and how large, in pixels. */
interface Props {
  discoveryId: string;
  size?: number;
}

/** Draws a keepsake as a small green line drawing, or a sparkle for a keepsake the app does not know. */
export default function KeepsakeDrawing({ discoveryId, size = 48 }: Props) {
  const isKnown = discoveryId in KEEPSAKE_SHAPES;
  return (
    <svg
      className="keepsake-drawing"
      data-testid="keepsake-drawing"
      viewBox="0 0 48 48"
      width={size}
      height={size}
      aria-hidden
      data-keepsake={isKnown ? discoveryId : "unknown"}
      fill="var(--green-50)"
      stroke="var(--green-700)"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {isKnown ? KEEPSAKE_SHAPES[discoveryId] : UNKNOWN_KEEPSAKE_SHAPE}
    </svg>
  );
}
