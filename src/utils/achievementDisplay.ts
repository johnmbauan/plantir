import i18n from "@/i18n";
import type { Translate } from "@/i18n/translate";

/** Gets the name and description of an achievement in the person's language, or the given fallback. */
export function getAchievementCopy(
  key: string,
  fallback: { name?: string; description?: string } = {},
): { name: string; description: string } {
  return {
    name: i18n.t(`garden.achievements.${key}.name`, {
      defaultValue: fallback.name ?? key,
    }),
    description: i18n.t(`garden.achievements.${key}.description`, {
      defaultValue: fallback.description ?? "",
    }),
  };
}

/** Gets the name of a garden creature in the person's language, or the fallback when it has none. */
export function getCreatureName(t: Translate, creatureKey: string, fallbackName?: string): string {
  const options = fallbackName === undefined ? undefined : { defaultValue: fallbackName };
  return t(`garden.creatures.${creatureKey}.name`, options);
}
