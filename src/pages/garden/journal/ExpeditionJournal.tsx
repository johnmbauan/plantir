import { Progress, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { EXPEDITION_DESTINATIONS } from "@domain/gardenCatalog";
import type { EarnedAchievement } from "@/services/achievementService";
import type { UserDiscovery, UserExpedition } from "@/services/expeditionService";
import JournalStory from "./JournalStory";
import KeepsakeDrawing from "./KeepsakeDrawing";
import "./ExpeditionJournal.css";

/** Holds the expeditions and keepsakes to show, and who lives in the Garden so each team can be drawn. */
interface Props {
  expeditions: UserExpedition[];
  discoveries: UserDiscovery[];
  earned: EarnedAchievement[];
}

/**
 * Shows the journal.
 * - Every story the teams brought home, latest first.
 * - Beside them, the keepsakes found so far and how many are still out there.
 * - How much of each trail the teams know.
 */
export default function ExpeditionJournal({ expeditions, discoveries, earned }: Props) {
  const { t } = useTranslation();
  const welcomed = expeditions
    .filter((row) => row.status === "welcomed")
    .sort((left, right) => Date.parse(right.returnsAt) - Date.parse(left.returnsAt));
  const visitedTrailIds = new Set(welcomed.map((row) => row.destinationId));
  const foundIds = new Set(discoveries.map((item) => item.discoveryId));
  const allKeepsakeIds = EXPEDITION_DESTINATIONS.flatMap((destination) => destination.discoveryIds);
  const keepsakesLeft = allKeepsakeIds.filter((id) => !foundIds.has(id)).length;
  const keepsakes = discoveries
    .slice()
    .sort((left, right) => Date.parse(right.unlockedAt) - Date.parse(left.unlockedAt));

  return (
    <div className="expedition-journal">
      <section className="expedition-journal__stories" aria-label={t("garden.journal.stories")}>
        {welcomed.length === 0 ? (
          <div className="expedition-journal__empty">
            <Text fw={700}>{t("garden.journal.empty")}</Text>
            <Text c="dimmed" mt={4}>{t("garden.journal.emptyHint")}</Text>
          </div>
        ) : (
          welcomed.map((row, index) => (
            <JournalStory
              key={row.id}
              expedition={row}
              earned={earned}
              foundIds={discoveries.filter((item) => item.expeditionId === row.id).map((item) => item.discoveryId)}
              isLatest={index === 0}
            />
          ))
        )}
      </section>

      <aside className="expedition-journal__aside">
        <section aria-labelledby="journal-keepsakes-title">
          <Title order={3} id="journal-keepsakes-title" className="expedition-journal__aside-title">
            {t("garden.journal.keepsakes")}
          </Title>
          <ul className="expedition-journal__keepsakes">
            {keepsakes.map((item) => {
              const trail = EXPEDITION_DESTINATIONS.find((destination) => destination.discoveryIds.includes(item.discoveryId));
              return (
                <li className="expedition-journal__keepsake" key={item.discoveryId}>
                  <KeepsakeDrawing discoveryId={item.discoveryId} />
                  <Text size="sm" fw={700}>{t(`garden.discoveries.${item.discoveryId}`)}</Text>
                  {trail && <Text size="xs" c="dimmed">{t(`garden.destinations.${trail.id}.name`)}</Text>}
                </li>
              );
            })}
            {keepsakesLeft > 0 && (
              <li className="expedition-journal__keepsake expedition-journal__keepsake--waiting">
                <Text size="sm" c="dimmed">
                  {keepsakes.length === 0
                    ? t("garden.journal.allOutThere", { total: keepsakesLeft })
                    : t("garden.journal.moreOutThere", { count: keepsakesLeft })}
                </Text>
              </li>
            )}
          </ul>
        </section>

        <section aria-labelledby="journal-trails-title">
          <Title order={3} id="journal-trails-title" className="expedition-journal__aside-title">
            {t("garden.journal.destinations")}
          </Title>
          <ul className="expedition-journal__trails">
            {EXPEDITION_DESTINATIONS.map((destination) => {
              const name = t(`garden.destinations.${destination.id}.name`);
              const total = destination.discoveryIds.length;
              const foundCount = destination.discoveryIds.filter((id) => foundIds.has(id)).length;
              const status = visitedTrailIds.has(destination.id)
                ? t("garden.journal.foundOf", { found: foundCount, total })
                : t("garden.journal.unvisited");
              return (
                <li key={destination.id}>
                  <div className="expedition-journal__trail-head">
                    <Text size="sm" fw={700}>{name}</Text>
                    <Text size="xs" c="dimmed">{status}</Text>
                  </div>
                  <Progress
                    value={total === 0 ? 0 : (foundCount / total) * 100}
                    size="sm"
                    color="var(--green-500)"
                    aria-label={`${name}: ${status}`}
                  />
                </li>
              );
            })}
          </ul>
        </section>
      </aside>
    </div>
  );
}
