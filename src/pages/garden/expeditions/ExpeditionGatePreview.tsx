import { GARDEN_GATE_SLOTS, type AchievementKey, type GardenVisualStage } from "@/constants/achievements";
import type { EarnedAchievement } from "@/services/achievementService";
import { getGardenBackdrop } from "@/components/garden/gardenBackdrop";
import { GardenSprite } from "@/components/garden/GardenSprites";
import { useTimeOfDay } from "@/components/garden/useTimeOfDay";

/** Holds the chosen team, the creatures they are drawn from and the Garden's stage. */
interface Props {
  team: AchievementKey[];
  earned: EarnedAchievement[];
  visualStage: GardenVisualStage;
}

/** Shows a strip of the Garden with the chosen creatures waiting on the path, on phones where the scene is out of view. */
export default function ExpeditionGatePreview({ team, earned, visualStage }: Props) {
  const timeOfDay = useTimeOfDay();
  const members = team
    .map((key) => earned.find((creature) => creature.key === key))
    .filter((creature): creature is EarnedAchievement => Boolean(creature));

  return (
    <div className="expedition-gate" data-testid="expedition-gate" aria-hidden>
      <img className="expedition-gate__painting" src={getGardenBackdrop(visualStage, timeOfDay)} alt="" />
      {members.map((creature, order) => (
        <span
          key={creature.key}
          className="expedition-gate__member"
          style={{ left: `${GARDEN_GATE_SLOTS[order].x}%`, top: `${GARDEN_GATE_SLOTS[order].y}%` }}
        >
          <GardenSprite element={creature.garden_element} size={44} />
        </span>
      ))}
    </div>
  );
}
