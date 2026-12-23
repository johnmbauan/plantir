import { Button, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { EarnedAchievement } from "@/services/achievementService";
import type { UserExpedition } from "@/services/expeditionService";
import { expeditionStory, storyParagraphs } from "./expeditionStory";
import { findLatestReturn } from "./findLatestReturn";
import { GardenSprite } from "@/components/garden/GardenSprites";

/** Holds the expeditions to look through, the creatures who live in the Garden and the address of the page with the whole story. */
interface Props {
  expeditions: UserExpedition[];
  earned: EarnedAchievement[];
  storyPath: string;
}

/** Shows the team that came home last, where they went, and the first lines of their story. */
export default function GardenLatestStory({ expeditions, earned, storyPath }: Props) {
  const { t, i18n } = useTranslation();
  const latest = findLatestReturn(expeditions);
  if (!latest) return null;

  const locale = i18n.language.startsWith("it") ? "it-IT" : "en-GB";
  const date = new Date(latest.returns_at).toLocaleDateString(locale, { day: "numeric", month: "long" });
  const story = expeditionStory(latest, t);
  const opening = story ? storyParagraphs(story.story)[0] : null;

  return (
    <section className="garden-story" aria-labelledby="garden-story-title">
      <div className="garden-story__team" aria-hidden>
        {latest.team.map((key) => {
          const member = earned.find((item) => item.key === key);
          return member ? <GardenSprite key={key} element={member.garden_element} size={52} /> : null;
        })}
      </div>
      <div className="garden-story__text">
        <Title order={3} id="garden-story-title">
          {t("garden.latestStory.title", { trail: t(`garden.destinations.${latest.destination_id}.name`), date })}
        </Title>
        {opening && <Text className="garden-story__opening">{opening}</Text>}
      </div>
      <Button component={Link} to={storyPath} variant="default">{t("garden.latestStory.read")}</Button>
    </section>
  );
}
