export function batteryMantineColor(percent: number | null): string {
  if (percent === null) return "dimmed";
  if (percent < 15) return "red";
  if (percent < 30) return "orange";
  return "green";
}

export function batteryCssColor(percent: number | null): string | undefined {
  const color = batteryMantineColor(percent);
  if (color === "red") return "var(--mantine-color-red-7)";
  if (color === "orange") return "var(--mantine-color-orange-7)";
  return undefined;
}

/** Picks the text colour of a battery level: red when it is almost empty, terracotta when it is low, quiet otherwise. */
export function getBatteryTextColor(percent: number): string {
  if (percent < 15) return "var(--danger-700)";
  if (percent < 30) return "var(--terracotta-700)";
  return "var(--ink-quiet)";
}

export function humidityMantineColor(percent: number | null): string {
  if (percent === null) return "dimmed";
  if (percent >= 50) return "green";
  if (percent >= 25) return "yellow";
  return "red";
}
