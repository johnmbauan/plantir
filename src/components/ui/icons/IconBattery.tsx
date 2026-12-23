import type { IconProps } from "./types";

interface IconBatteryProps extends IconProps {
  /** Fills the battery to this charge. Without it, the battery is a plain symbol with a little charge. */
  percent?: number;
}

/** Holds how wide the fill is when the battery is full: it spans x = 2.5 to 11.5 inside the body. */
const FULL_FILL_WIDTH = 9;
const SYMBOL_FILL_WIDTH = 2.5;

/** Draws a battery, filled to a charge or as a plain symbol. */
export default function IconBattery({ size = 14, percent }: IconBatteryProps) {
  const fillWidth = percent == null ? SYMBOL_FILL_WIDTH : (Math.max(0, Math.min(100, percent)) / 100) * FULL_FILL_WIDTH;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="1" y="5.5" width="11.5" height="5" rx="1.5" />
      <path d="M12.5 7.5 H15 V8.5 H12.5" />
      {fillWidth > 0 && (
        <rect x="2.5" y="7" width={fillWidth} height="2" rx="0.5" fill="currentColor" stroke="none" />
      )}
    </svg>
  );
}
