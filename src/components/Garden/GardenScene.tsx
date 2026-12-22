import { useEffect, useState } from "react";
import { useMediaQuery } from "@mantine/hooks";
import { useTranslation } from "react-i18next";
import { GARDEN_LAYOUT, type AchievementKey, type GardenVisualStage } from "@/constants/achievements";
import type { EarnedAchievement } from "@/services/achievementService";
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
import GardenElement from "./GardenElement";
import "./GardenScene.css";

/** Holds what the Garden scene shows: its stage, the creatures who live there and what they are doing. */
interface Props {
  visualStage: GardenVisualStage;
  earned: EarnedAchievement[];
  newlyUnlockedKeys: string[];
  travelingKeys?: AchievementKey[];
  onSelectCreature?: (key: AchievementKey) => void;
  timeOfDay?: TimeOfDay;
  isFullWidth?: boolean;
}

export type TimeOfDay = "dawn" | "day" | "dusk" | "night";

/** How much larger creatures are drawn when the scene fills a wide screen, so they keep their presence. */
const WIDE_SCENE_SIZE_SCALE = 1.35;

const BACKDROPS: Record<GardenVisualStage, Record<TimeOfDay, string>> = {
  soil: { dawn: soilDawn, day: soilDay, dusk: soilDusk, night: soilNight },
  garden: { dawn: gardenDawn, day: gardenDay, dusk: gardenDusk, night: gardenNight },
  forest: { dawn: forestDawn, day: forestDay, dusk: forestDusk, night: forestNight },
};

function getTimeOfDay(date = new Date()): TimeOfDay {
  const hour = date.getHours();
  if (hour >= 5 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 18) return "day";
  if (hour >= 18 && hour < 21) return "dusk";
  return "night";
}

function useTimeOfDay() {
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(() => getTimeOfDay());

  useEffect(() => {
    const updateTimeOfDay = () => setTimeOfDay(getTimeOfDay());
    const interval = window.setInterval(updateTimeOfDay, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  return timeOfDay;
}

function GardenBackdrop({ visualStage, timeOfDay }: { visualStage: GardenVisualStage; timeOfDay: TimeOfDay }) {
  return (
    <img
      className="garden-backdrop-image"
      src={BACKDROPS[visualStage][timeOfDay]}
      alt=""
    />
  );
}

/** Draws the Garden painting with the creatures who live there. Creatures that have not moved in yet stay out of the scene. */
export default function GardenScene({
  visualStage,
  earned,
  newlyUnlockedKeys,
  travelingKeys = [],
  onSelectCreature,
  timeOfDay: timeOfDayOverride,
  isFullWidth = false,
}: Props) {
  const { t } = useTranslation();
  const detectedTimeOfDay = useTimeOfDay();
  const timeOfDay = timeOfDayOverride ?? detectedTimeOfDay;
  const isWideScreen = useMediaQuery("(min-width: 62em)");
  const sizeScale = isFullWidth && isWideScreen ? WIDE_SCENE_SIZE_SCALE : 1;

  // Paints from back to front by layout y, so overlapping creatures look grounded.
  const ordered = [...earned].sort((a, b) => {
    const ay = GARDEN_LAYOUT[a.garden_element].y;
    const by = GARDEN_LAYOUT[b.garden_element].y;
    return ay - by || a.sort_order - b.sort_order;
  });

  return (
    <div
      className={`garden-scene garden-scene--${visualStage} garden-scene--${timeOfDay}${isFullWidth ? " garden-scene--full-width" : ""}`}
      role="group"
      aria-label={t("garden.sceneAria")}
    >
      <div className="garden-backdrop" aria-hidden>
        <GardenBackdrop visualStage={visualStage} timeOfDay={timeOfDay} />
      </div>

      {ordered.map((definition) => (
        <GardenElement
          key={definition.key}
          definition={definition}
          earned
          sizeScale={sizeScale}
          animateIn={newlyUnlockedKeys.includes(definition.key)}
          traveling={travelingKeys.includes(definition.key)}
          onSelect={onSelectCreature}
        />
      ))}
    </div>
  );
}
