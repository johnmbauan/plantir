import { useMemo } from "react";
import { useAsyncData } from "@/hooks/useAsyncData";
import {
  fetchAllDefinitions,
  fetchGardenState,
  type AchievementDefinition,
  type EarnedAchievement,
} from "@/services/achievementService";
import { getGardenTier, type GardenTier } from "@/constants/achievements";

/** Holds every creature of the garden, the ones the person has earned, and the garden tier they reach. */
export interface UseGardenStateResult {
  loading: boolean;
  allDefinitions: AchievementDefinition[];
  earned: EarnedAchievement[];
  earnedCount: number;
  tier: GardenTier;
}

/** Holds what one load of the garden reads. */
interface GardenData {
  allDefinitions: AchievementDefinition[];
  earned: EarnedAchievement[];
}

/** Stay the same between renders, so memos that read the garden do not run again while it is empty. */
const NO_DEFINITIONS: AchievementDefinition[] = [];
const NO_EARNED: EarnedAchievement[] = [];

/** Reads every creature and the ones the person has earned. A failure is logged and shows an empty garden. */
async function loadGarden(): Promise<GardenData> {
  try {
    const [allDefinitions, state] = await Promise.all([fetchAllDefinitions(), fetchGardenState()]);
    return { allDefinitions, earned: state.earned };
  } catch (err) {
    console.error("Failed to load garden:", err);
    throw err;
  }
}

/** Loads the garden once, when the page opens. */
export function useGardenState(): UseGardenStateResult {
  const { data, status } = useAsyncData(loadGarden);
  const allDefinitions = data?.allDefinitions ?? NO_DEFINITIONS;
  const earned = data?.earned ?? NO_EARNED;
  const tier = useMemo(() => getGardenTier(earned.length), [earned.length]);

  return { loading: status === "loading", allDefinitions, earned, earnedCount: earned.length, tier };
}
