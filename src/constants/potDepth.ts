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

export type PotDepthClass = (typeof POT_DEPTH_CLASSES)[number];

/** Max boost (percentage points) at raw humidity 50%. */
export const POT_DEPTH_BOOST_K: Record<PotDepthClass, number> = {
  compact: 0,
  small: 6,
  medium: 12,
  large: 18,
  deep: 25,
  in_ground: 4,
};

export function isPotDepthClass(value: string | null | undefined): value is PotDepthClass {
  return value != null && (POT_DEPTH_CLASSES as readonly string[]).includes(value);
}
