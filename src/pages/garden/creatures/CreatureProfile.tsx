import { Modal, Progress, Text, Title } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { useTranslation } from "react-i18next";
import type { AchievementKey, GardenVisualStage } from "@/constants/achievements";
import { creatureTalents } from "@/constants/creatures";
import { BOND_LEVEL_THRESHOLDS, pointsToNextLevel } from "@/constants/expeditions";
import type { AchievementDefinition, EarnedAchievement } from "@/services/achievementService";
import type { BondEvent, CreatureBond, UserDiscovery, UserExpedition } from "@/services/expeditionService";
import { achievementCopy } from "@/utils/achievementDisplay";
import { joinNamesAsList } from "@/utils/text";
import { getGardenBackdrop } from "@/components/garden/gardenBackdrop";
import { GardenSprite } from "@/components/garden/GardenSprites";
import { useTimeOfDay } from "@/components/garden/useTimeOfDay";
import "./CreatureProfile.css";

/** The first bond level that opens a mission only this creature can lead. */
const MISSION_BOND_LEVEL = 4;

/** The last bond level, where no next level is left to reach. */
const HIGHEST_BOND_LEVEL = 5;

/** Holds one line of the outings list: where the creature went or why the bond grew, when, and what it brought back. */
interface OutingRow {
  key: string;
  title: string;
  happenedAt: string;
  date: string;
  outcome: string | null;
}

/** Holds the words and formats that building the outings list needs, so it can run outside a component. */
interface OutingWording {
  untitled: string;
  bondGrew: string;
  translate: (key: string, options?: Record<string, unknown>) => string;
  hasText: (key: string) => boolean;
  formatDate: (iso: string) => string;
}

/** Gets the name of a trail, or null when the id is not a trail the app knows. */
function getTrailName(id: string, wording: OutingWording): string | null {
  const key = `garden.destinations.${id}.name`;
  return wording.hasText(key) ? wording.translate(key) || null : null;
}

/**
 * Builds the outings list, latest first.
 * - Each welcomed expedition appears once, with what it found or whether the bond grew.
 * - Bond growth from an expedition not in the history appears on its own line.
 * - Bond growth from looking after plants appears with its reason.
 */
function buildOutingRows(
  history: UserExpedition[],
  events: BondEvent[],
  discoveries: UserDiscovery[],
  wording: OutingWording,
): OutingRow[] {
  const matchedEventIds = new Set<string>();
  const rows: OutingRow[] = history.slice(0, 6).map((row) => {
    const matched = events.filter(
      (event) => event.source === "expedition" && (event.subject_id === row.id || event.subject_id === row.destination_id),
    );
    for (const event of matched) matchedEventIds.add(event.id);
    const found = discoveries
      .filter((item) => item.expedition_id === row.id)
      .map((item) => wording.translate(`garden.discoveries.${item.discovery_id}`));
    const outcome = found.length > 0
      ? wording.translate("garden.profile.found", { items: joinNamesAsList(found, wording.translate("common.and")) })
      : matched.length > 0 ? wording.bondGrew : null;
    const happenedAt = row.returns_at || row.started_at;
    return {
      key: row.id,
      title: getTrailName(row.destination_id, wording) ?? wording.untitled,
      happenedAt,
      date: wording.formatDate(happenedAt),
      outcome,
    };
  });

  for (const event of events) {
    if (matchedEventIds.has(event.id)) continue;
    const isExpedition = event.source === "expedition";
    rows.push({
      key: event.id,
      title: isExpedition
        ? getTrailName(event.subject_id, wording) ?? wording.untitled
        : wording.translate(`garden.bondReasons.${event.reason_code}`, { defaultValue: event.reason_code }),
      happenedAt: event.created_at,
      date: wording.formatDate(event.created_at),
      outcome: isExpedition ? wording.bondGrew : null,
    });
  }

  return rows.sort((first, second) => second.happenedAt.localeCompare(first.happenedAt));
}

/** Holds the creature to show, how it came to live in the Garden, its bond and what it has done. */
interface Props {
  creatureKey: AchievementKey;
  definition: AchievementDefinition;
  earned: EarnedAchievement;
  bond: CreatureBond | null;
  events: BondEvent[];
  discoveries: UserDiscovery[];
  history: UserExpedition[];
  visualStage: GardenVisualStage;
  onClose: () => void;
}

/**
 * Shows a creature's profile: a large portrait, its latest memory, the bond, its strengths and its outings.
 * Sections with nothing to show are left out. On phones the profile fills the screen.
 */
export default function CreatureProfile({
  creatureKey,
  definition,
  earned,
  bond,
  events,
  discoveries,
  history,
  visualStage,
  onClose,
}: Props) {
  const { t, i18n } = useTranslation();
  const isPhone = useMediaQuery("(max-width: 47.99em)");
  const timeOfDay = useTimeOfDay();
  const locale = i18n.language.startsWith("it") ? "it-IT" : "en-GB";
  const name = t(`garden.creatures.${creatureKey}.name`);
  const points = bond?.bond_points ?? 0;
  const level = bond?.bond_level ?? 1;
  const bondPath = pointsToNextLevel(points);
  const nextThreshold = bondPath.next ?? BOND_LEVEL_THRESHOLDS[4];
  const memoryCount = Math.min(4, Math.max(0, level - 1));
  const memories = Array.from({ length: memoryCount }, (_, index) => t(`garden.creatures.${creatureKey}.memories.${memoryCount - index}`));
  const talents = creatureTalents(creatureKey);
  const outings = buildOutingRows(history, events.slice(0, 10), discoveries, {
    untitled: t("garden.profile.outingUntitled"),
    bondGrew: t("garden.profile.outingBond"),
    translate: t,
    hasText: (key) => i18n.exists(key),
    formatDate: (iso) => new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short" }),
  });
  const movedInDate = new Date(earned.unlocked_at).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });

  return (
    <Modal
      opened
      onClose={onClose}
      title={name}
      size="lg"
      centered
      fullScreen={isPhone}
      closeButtonProps={{ "aria-label": t("common.close") }}
      transitionProps={{ duration: 0 }}
      classNames={{ title: "creature-profile__name" }}
    >
      <div className="creature-profile">
        <div className="creature-profile__portrait">
          <img className="creature-profile__painting" src={getGardenBackdrop(visualStage, timeOfDay)} alt="" />
          <span className="creature-profile__sprite">
            <GardenSprite element={definition.garden_element} size={150} animated />
          </span>
        </div>

        <Text>
          {t(`garden.creatures.${creatureKey}.intro`)} {t(`garden.creatures.${creatureKey}.personality`)}
        </Text>

        {memories.length > 0 && (
          <section className="creature-profile__memory" aria-labelledby="creature-memory-title">
            <Text component="h3" fw={700} size="sm" id="creature-memory-title">{t("garden.profile.latestMemory")}</Text>
            <p className="creature-profile__memory-text">{memories[0]}</p>
            {memories.length > 1 && (
              <>
                <Text component="h4" fw={700} size="sm" mt="sm">{t("garden.profile.earlierMemories")}</Text>
                <ul className="creature-profile__earlier">
                  {memories.slice(1).map((memory) => <li key={memory}>{memory}</li>)}
                </ul>
              </>
            )}
          </section>
        )}

        <section aria-labelledby="creature-bond-title">
          <div className="creature-profile__bond-head">
            <Title order={3} id="creature-bond-title" className="creature-profile__section-title">
              {t(`garden.bondLevels.${level}`)}
            </Title>
            {level < HIGHEST_BOND_LEVEL && (
              <Text size="sm" c="dimmed">
                {t("garden.profile.bondProgress", { points, needed: nextThreshold, label: t(`garden.bondLevels.${level + 1}`) })}
              </Text>
            )}
          </div>
          <Progress
            value={bondPath.progress * 100}
            color="var(--green-500)"
            mt={8}
            aria-label={t("garden.profile.bond")}
          />
          <Text size="sm" c="dimmed" mt={8}>
            {level < HIGHEST_BOND_LEVEL ? t("garden.profile.bondHelp", { name }) : t("garden.profile.maxBond")}
          </Text>
        </section>

        <section aria-labelledby="creature-talents-title">
          <Title order={3} id="creature-talents-title" className="creature-profile__section-title">
            {t("garden.profile.talents")}
          </Title>
          <ul className="creature-profile__talents">
            {talents.map((talent) => <li key={talent}>{t(`garden.talents.${talent}`)}</li>)}
          </ul>
        </section>

        {level >= MISSION_BOND_LEVEL && (
          <section aria-labelledby="creature-mission-title">
            <Title order={3} id="creature-mission-title" className="creature-profile__section-title">
              {t("garden.profile.personalExpedition")}
            </Title>
            <Text size="sm" mt={4}>{t("garden.profile.personalOpen")}</Text>
          </section>
        )}

        {outings.length > 0 && (
          <section aria-labelledby="creature-outings-title">
            <Title order={3} id="creature-outings-title" className="creature-profile__section-title">
              {t("garden.profile.outings")}
            </Title>
            <ul className="creature-profile__outings">
              {outings.map((row) => (
                <li key={row.key}>
                  <div className="creature-profile__outing-head">
                    <Text fw={700}>{row.title}</Text>
                    <Text size="sm" c="dimmed">{row.date}</Text>
                  </div>
                  {row.outcome && <Text size="sm">{row.outcome}</Text>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <Text size="sm" c="dimmed" className="creature-profile__moved-in">
          {t("garden.profile.movedIn", { date: movedInDate, milestone: achievementCopy(creatureKey, definition).name })}
        </Text>
      </div>
    </Modal>
  );
}
