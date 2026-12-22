import { Skeleton } from "@mantine/core";
import GardenScene from "./GardenScene";
import type { AchievementKey, GardenTier } from "@/constants/achievements";
import type { EarnedAchievement } from "@/services/achievementService";

/** Holds the Garden scene's creatures and state, and what happens when someone picks a creature. */
interface Props {
  loading: boolean;
  earned: EarnedAchievement[];
  tier: GardenTier;
  newlyUnlockedKeys?: string[];
  travelingKeys?: AchievementKey[];
  gatheringKeys?: AchievementKey[];
  onSelectCreature?: (key: AchievementKey) => void;
}

/** Shows the Garden scene across the full width of the page, or a placeholder while it loads. */
export default function GardenSection({
  loading,
  earned,
  tier,
  newlyUnlockedKeys = [],
  travelingKeys = [],
  gatheringKeys = [],
  onSelectCreature,
}: Props) {
  if (loading) {
    return <Skeleton data-testid="garden-loading-skeleton" className="garden-scene--full-width" radius={0} />;
  }

  return (
    <GardenScene
      visualStage={tier.visualStage}
      earned={earned}
      newlyUnlockedKeys={newlyUnlockedKeys}
      travelingKeys={travelingKeys}
      gatheringKeys={gatheringKeys}
      onSelectCreature={onSelectCreature}
      isFullWidth
    />
  );
}
