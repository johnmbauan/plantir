import type { PlantStatus } from "@/types";

/** The one colour that means "this plant needs water", wherever the app says so. */
export const WATERING_COLOR = "var(--water-700)";

const NO_CURRENT_READING_COLOR = "var(--stone-500)";

const MOISTURE_BAR_COLOR: Record<PlantStatus, string> = {
  HEALTHY: "var(--green-500)",
  WATERING_NEEDED: WATERING_COLOR,
  OFFLINE: NO_CURRENT_READING_COLOR,
  NO_SENSOR: NO_CURRENT_READING_COLOR,
  RECHARGE_NEEDED: NO_CURRENT_READING_COLOR,
};

/**
 * Lists the statuses that can colour the moisture bar, the strongest first.
 * An offline plant stays grey even when its last reading was dry, because that reading is old.
 */
const MOISTURE_BAR_PRIORITY: PlantStatus[] = ["OFFLINE", "NO_SENSOR", "WATERING_NEEDED", "HEALTHY"];

/** Works out the colour of a plant's moisture bar from its statuses. */
export function getMoistureBarColor(statuses: PlantStatus[]): string {
  const strongestStatus = MOISTURE_BAR_PRIORITY.find((status) => statuses.includes(status));
  return MOISTURE_BAR_COLOR[strongestStatus ?? "HEALTHY"];
}
