import type { AchievementDefinition, EarnedAchievement } from "@/services/achievementService";

/** How many creatures still to come the Garden shows at once. */
const NEXT_VISITOR_COUNT = 3;

/** Finds the next creatures that could move in: the first ones not yet earned, leaving out secret ones. */
export function findNextVisitors(
  allDefinitions: AchievementDefinition[],
  earned: EarnedAchievement[],
): AchievementDefinition[] {
  const earnedKeys = new Set(earned.map((item) => item.key));
  return allDefinitions
    .filter((definition) => !earnedKeys.has(definition.key) && !definition.is_hidden)
    .sort((left, right) => left.sort_order - right.sort_order)
    .slice(0, NEXT_VISITOR_COUNT);
}
