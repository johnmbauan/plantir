import { useMediaQuery } from "@mantine/hooks";
import { useTranslation } from "react-i18next";
import {
  GARDEN_GATE_SLOTS,
  GARDEN_LAYOUT,
  type AchievementKey,
  type GardenPoint,
  type GardenVisualStage,
} from "@/constants/achievements";
import type { EarnedAchievement } from "@/services/achievementService";
import { getGardenBackdrop, type TimeOfDay } from "@/components/garden/gardenBackdrop";
import GardenElement from "./GardenElement";
import { useTimeOfDay } from "@/components/garden/useTimeOfDay";
import "./GardenScene.css";

/** Holds what the Garden scene shows: its stage, the creatures who live there and what they are doing. */
interface Props {
  visualStage: GardenVisualStage;
  earned: EarnedAchievement[];
  /** Lists creatures that play their arrival animation; only the Storybook preview sets it. */
  newlyUnlockedKeys?: string[];
  travelingKeys?: AchievementKey[];
  gatheringKeys?: AchievementKey[];
  onSelectCreature?: (key: AchievementKey) => void;
  timeOfDay?: TimeOfDay;
  isFullWidth?: boolean;
}

/** How much larger creatures are drawn when the scene fills a wide screen, so they keep their presence. */
const WIDE_SCENE_SIZE_SCALE = 1.35;

/** Finds where on the path a chosen creature waits, or undefined when it was not chosen. */
function findGatePosition(key: AchievementKey, gatheringKeys: AchievementKey[]): GardenPoint | undefined {
  const order = gatheringKeys.indexOf(key);
  return order >= 0 ? GARDEN_GATE_SLOTS[order] : undefined;
}

function GardenBackdrop({ visualStage, timeOfDay }: { visualStage: GardenVisualStage; timeOfDay: TimeOfDay }) {
  return (
    <img
      className="garden-backdrop-image"
      src={getGardenBackdrop(visualStage, timeOfDay)}
      alt=""
    />
  );
}

/**
 * Draws the Garden painting with the creatures who live there.
 * - Creatures that have not moved in yet stay out of the scene.
 * - Creatures chosen for an expedition wait on the path, in the order they were chosen.
 */
export default function GardenScene({
  visualStage,
  earned,
  newlyUnlockedKeys = [],
  travelingKeys = [],
  gatheringKeys = [],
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
          gatePosition={findGatePosition(definition.key, gatheringKeys)}
          animateIn={newlyUnlockedKeys.includes(definition.key)}
          traveling={travelingKeys.includes(definition.key)}
          onSelect={onSelectCreature}
        />
      ))}
    </div>
  );
}
