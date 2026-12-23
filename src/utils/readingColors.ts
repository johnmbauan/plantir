/** Holds the battery level below which a battery counts as almost empty. */
export const BATTERY_ALMOST_EMPTY_PERCENT = 15;

/** Holds the battery level below which a battery counts as low. */
export const BATTERY_LOW_PERCENT = 30;

/** Names how full a battery is: almost empty, low, or fine. */
type BatteryBand = "almostEmpty" | "low" | "fine";

/** Tells how full a battery is, from its level in percent. */
function getBatteryBand(percent: number): BatteryBand {
  if (percent < BATTERY_ALMOST_EMPTY_PERCENT) return "almostEmpty";
  if (percent < BATTERY_LOW_PERCENT) return "low";
  return "fine";
}

/** Picks the Mantine colour of a battery level: red when almost empty, orange when low, green otherwise. */
export function batteryMantineColor(percent: number | null): string {
  if (percent === null) return "dimmed";
  return { almostEmpty: "red", low: "orange", fine: "green" }[getBatteryBand(percent)];
}

/** Picks the text colour of a battery level: red when it is almost empty, terracotta when it is low, quiet otherwise. */
export function getBatteryTextColor(percent: number): string {
  return {
    almostEmpty: "var(--danger-700)",
    low: "var(--terracotta-700)",
    fine: "var(--ink-quiet)",
  }[getBatteryBand(percent)];
}

/** Picks the Mantine colour of a humidity level: green when moist, yellow when drying, red when dry. */
export function humidityMantineColor(percent: number | null): string {
  if (percent === null) return "dimmed";
  if (percent >= 50) return "green";
  if (percent >= 25) return "yellow";
  return "red";
}
