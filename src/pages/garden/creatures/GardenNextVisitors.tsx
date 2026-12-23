import { Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { AchievementDefinition, EarnedAchievement } from "@/services/achievementService";
import { getAchievementCopy } from "@/utils/achievementDisplay";
import { findNextVisitors } from "./findNextVisitors";
import { GardenSprite } from "@/components/garden/GardenSprites";

/** Holds every creature the Garden knows, and the ones who already live there. */
interface Props {
  allDefinitions: AchievementDefinition[];
  earned: EarnedAchievement[];
}

/** Shows the outlines of the next three creatures that could move in, each with what brings it. */
export default function GardenNextVisitors({ allDefinitions, earned }: Props) {
  const { t } = useTranslation();
  const nextVisitors = findNextVisitors(allDefinitions, earned);
  if (nextVisitors.length === 0) return null;

  return (
    <section className="garden-next" aria-labelledby="garden-next-title">
      <Title order={3} id="garden-next-title">{t("garden.nextVisitors.title")}</Title>
      <Text c="dimmed" mt={4}>{t("garden.nextVisitors.lead")}</Text>
      <ul className="garden-next__list">
        {nextVisitors.map((definition) => (
          <li className="garden-next__card" key={definition.key}>
            <span className="garden-next__outline" aria-hidden>
              <GardenSprite element={definition.garden_element} size={64} />
            </span>
            <Text fw={700}>{getAchievementCopy(definition.key, definition).description}</Text>
          </li>
        ))}
      </ul>
    </section>
  );
}
