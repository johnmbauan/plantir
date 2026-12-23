import { useState } from "react";
import { Anchor, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { EarnedAchievement } from "@/services/achievementService";
import type { UserExpedition } from "@/services/expeditionService";
import { joinNamesAsList } from "@/utils/text";
import { expeditionStory, storyParagraphs } from "./expeditionStory";
import { GardenSprite } from "@/components/garden/GardenSprites";
import KeepsakeDrawing from "./KeepsakeDrawing";
import { formatDayMonth } from "@/i18n/dateLocale";
import { getCreatureName } from "@/utils/achievementDisplay";

/** Holds the expedition the story tells, who lives in the Garden, what the team found, and whether it is the latest return. */
interface Props {
  expedition: UserExpedition;
  earned: EarnedAchievement[];
  foundIds: string[];
  isLatest: boolean;
}

/**
 * Shows one page of the journal: where the team went, who went, the story they brought back and what they found.
 * The latest return is shown whole. Older ones show their opening lines until the reader asks for the rest.
 */
export default function JournalStory({ expedition, earned, foundIds, isLatest }: Props) {
  const { t, i18n } = useTranslation();
  const [isOpened, setIsOpened] = useState(false);
  const date = formatDayMonth(expedition.returnsAt, i18n.language, { month: "long" });
  const story = expeditionStory(expedition, t);
  const paragraphs = story ? [...storyParagraphs(story.story), ...(story.extra ? storyParagraphs(story.extra) : [])] : [];
  const isWhole = isLatest || isOpened || paragraphs.length === 0;
  const and = t("common.and");
  const teamNames = expedition.team.map((key) => getCreatureName(t, key));
  const foundNames = foundIds.map((id) => t(`garden.discoveries.${id}`));
  const hook = story?.hook ?? null;
  const titleId = `journal-story-${expedition.id}`;

  return (
    <article className={`journal-story${isLatest ? " journal-story--latest" : ""}`} aria-labelledby={titleId}>
      <Text size="sm" c="dimmed">{isLatest ? t("garden.journal.latestReturn", { date }) : date}</Text>
      <Title order={3} id={titleId} className="journal-story__title">
        {t(`garden.destinations.${expedition.destinationId}.name`)}
      </Title>

      {isWhole && (
        <div className="journal-story__team">
          <span className="journal-story__sprites" data-testid="journal-story-sprites" aria-hidden>
            {expedition.team.map((key) => {
              const member = earned.find((item) => item.key === key);
              return member ? <GardenSprite key={key} element={member.gardenElement} size={36} /> : null;
            })}
          </span>
          <Text size="sm" c="dimmed">{t("garden.journal.withTeam", { names: joinNamesAsList(teamNames, and) })}</Text>
        </div>
      )}

      {isWhole
        ? paragraphs.map((paragraph) => <p className="journal-story__paragraph" key={paragraph}>{paragraph}</p>)
        : <p className="journal-story__paragraph journal-story__paragraph--opening">{paragraphs[0]}</p>}

      {isWhole && (foundIds.length > 0 || hook) && (
        <div className="journal-story__found">
          {foundIds.length > 0 && <KeepsakeDrawing discoveryId={foundIds[0]} size={40} />}
          <Text>
            {foundIds.length > 0 && <strong>{t("garden.journal.found", { items: joinNamesAsList(foundNames, and) })}</strong>}
            {foundIds.length > 0 && hook && " "}
            {hook}
          </Text>
        </div>
      )}

      {!isLatest && paragraphs.length > 0 && (
        <Anchor
          component="button"
          type="button"
          className="journal-story__toggle"
          aria-expanded={isOpened}
          onClick={() => setIsOpened((current) => !current)}
        >
          {isOpened ? t("garden.journal.showLess") : t("garden.journal.readWhole")}
        </Anchor>
      )}
    </article>
  );
}
