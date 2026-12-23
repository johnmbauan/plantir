import type { GardenVisualStage } from "@/constants/achievements";
import soilDawn from "@/assets/garden/soil-dawn.webp";
import soilDay from "@/assets/garden/soil-day.webp";
import soilDusk from "@/assets/garden/soil-dusk.webp";
import soilNight from "@/assets/garden/soil-night.webp";
import gardenDawn from "@/assets/garden/garden-dawn.webp";
import gardenDay from "@/assets/garden/garden-day.webp";
import gardenDusk from "@/assets/garden/garden-dusk.webp";
import gardenNight from "@/assets/garden/garden-night.webp";
import forestDawn from "@/assets/garden/forest-dawn.webp";
import forestDay from "@/assets/garden/forest-day.webp";
import forestDusk from "@/assets/garden/forest-dusk.webp";
import forestNight from "@/assets/garden/forest-night.webp";

export type TimeOfDay = "dawn" | "day" | "dusk" | "night";

const BACKDROPS: Record<GardenVisualStage, Record<TimeOfDay, string>> = {
  soil: { dawn: soilDawn, day: soilDay, dusk: soilDusk, night: soilNight },
  garden: { dawn: gardenDawn, day: gardenDay, dusk: gardenDusk, night: gardenNight },
  forest: { dawn: forestDawn, day: forestDay, dusk: forestDusk, night: forestNight },
};

/** Works out the part of the day from the hour: dawn from 5, day from 8, dusk from 18 and night from 21. */
export function getTimeOfDay(date = new Date()): TimeOfDay {
  const hour = date.getHours();
  if (hour >= 5 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 18) return "day";
  if (hour >= 18 && hour < 21) return "dusk";
  return "night";
}

/** Gets the Garden painting for a stage of the Garden at a part of the day. */
export function getGardenBackdrop(visualStage: GardenVisualStage, timeOfDay: TimeOfDay): string {
  return BACKDROPS[visualStage][timeOfDay];
}
