// Holds the rules that decide how a plant is doing. The web app and the Edge Functions both
// import this file, so it uses no Deno globals and imports nothing outside this folder.

/**
 * Lists the stable pot-depth class keys. The keys never encode cm ranges, because the labels the
 * form shows (the potDepth.* translations) can change.
 */
export const POT_DEPTH_CLASSES = [
  "compact",
  "small",
  "medium",
  "large",
  "deep",
  "in_ground",
] as const;

/** Names how deep a plant's pot is, which decides how much its readings are boosted. */
export type PotDepthClass = (typeof POT_DEPTH_CLASSES)[number];

/** Holds the most percentage points each pot depth adds, reached at a raw reading of 50 %. */
export const POT_DEPTH_BOOST_K: Record<PotDepthClass, number> = {
  compact: 0,
  small: 6,
  medium: 12,
  large: 18,
  deep: 25,
  in_ground: 4,
};

/** Counts how many sleep cycles may pass without a reading before a sensor counts as offline. */
export const OFFLINE_SLEEP_MULTIPLIER = 2;

/** Holds the battery percentage below which the sensor needs recharging. */
export const BATTERY_RECHARGE_THRESHOLD = 10;

/** Tells whether a stored value is one of the known pot-depth classes. */
export function isPotDepthClass(value: string | null | undefined): value is PotDepthClass {
  return value != null && (POT_DEPTH_CLASSES as readonly string[]).includes(value);
}

/** Keeps a percentage in the inclusive 0–100 range. */
function getClampedPercent(value: number): number {
  return Math.min(100, Math.max(0, value));
}

/**
 * Maps a raw capacitive-probe reading (0–100) to an *effective* humidity, which the dashboard
 * shows and the watering rules use.
 *
 * Why: the Plantir probe only senses ~7 cm of soil. In taller pots the surface dries faster than
 * the lower volume (perched water table), so a low raw reading can understate how wet the pot
 * still is and push users to water too soon. When the plant has a pot depth class, a
 * depth-dependent boost is added. The device still stores the raw percentage unchanged.
 *
 * Shape: the boost is 0 at raw 0 % and 100 %, and peaks at raw 50 % (value `k` from
 * {@link POT_DEPTH_BOOST_K}). Near bone-dry readings the adjustment shrinks, so a true 0 % stays
 * 0 % and alerts can still fire.
 *
 * ```
 * boostFactor = 4 * (raw/100) * (1 - raw/100)   // 0 @0%, 1 @50%, 0 @100%
 * effective   = round(clamp(raw + k * boostFactor))
 * ```
 *
 * A missing, unknown or `compact` class leaves the reading as it is.
 *
 * Samples for class `large` (`k = 18`, UI band ~40–60 cm):
 * - raw 0 % → effective 0 %
 * - raw 5 % → effective 8 %
 * - raw 15 % → effective 24 %
 * - raw 50 % → effective 68 %
 * - raw 100 % → effective 100 %
 *
 * Samples for class `deep` (`k = 25`, UI band > 60 cm):
 * - raw 15 % → effective 28 %
 * - raw 50 % → effective 75 %
 *
 * Class `in_ground` (`k = 4`) gets a small boost only: open soil drains past the roots, so the
 * surface bias matters much less than in a deep pot.
 */
export function getEffectiveHumidity(
  rawPercent: number,
  potDepthClass: string | null | undefined,
): number {
  const raw = getClampedPercent(rawPercent);
  if (!isPotDepthClass(potDepthClass)) return Math.round(raw);

  const k = POT_DEPTH_BOOST_K[potDepthClass];
  if (k === 0) return Math.round(raw);

  // The parabola peaks at mid-scale: the full `k` at 50 %, tapering to 0 at both ends.
  const boostFactor = 4 * (raw / 100) * (1 - raw / 100);
  return Math.round(getClampedPercent(raw + k * boostFactor));
}

/**
 * Tells whether a sensor's last reading is too old, which happens when more than
 * {@link OFFLINE_SLEEP_MULTIPLIER} sleep cycles passed since it. A sensor that never reported
 * counts as offline.
 */
export function isReadingOffline(
  measuredAt: string | null,
  sleepDurationSeconds: number,
  nowMs: number,
): boolean {
  if (measuredAt == null) return true;
  const ageMs = nowMs - new Date(measuredAt).getTime();
  return ageMs > sleepDurationSeconds * OFFLINE_SLEEP_MULTIPLIER * 1000;
}

/** Tells whether a plant needs water: its effective humidity is strictly below its threshold. */
export function isWateringNeeded(effectiveHumidity: number, minHumidityThreshold: number): boolean {
  return effectiveHumidity < minHumidityThreshold;
}

/** Tells whether a sensor needs recharging: its battery is strictly below the recharge threshold. */
export function isBatteryRechargeNeeded(batteryPercent: number): boolean {
  return batteryPercent < BATTERY_RECHARGE_THRESHOLD;
}
