import { useTranslation } from "react-i18next";
import type { AchievementKey } from "@/constants/achievements";
import {
  EXPEDITION_TEAM_SIZE,
  getCreatureTalents,
  type ExpeditionDestination,
} from "@domain/gardenCatalog";
import type { EarnedAchievement } from "@/services/achievementService";
import { GardenSprite } from "@/components/garden/GardenSprites";
import { getCreatureName } from "@/utils/achievementDisplay";

/** Holds the creatures who can go, the trail, the team chosen so far and what picking a creature does. */
interface Props {
  earned: EarnedAchievement[];
  destination: ExpeditionDestination;
  team: AchievementKey[];
  onToggle: (key: AchievementKey) => void;
}

/**
 * Lists the creatures who can join an expedition, three to a row.
 * - Each shows the strength that helps on this trail, or else its main strength.
 * - Chosen creatures carry the number of the order they were chosen in.
 */
export default function ExpeditionCreaturePicker({ earned, destination, team, onToggle }: Props) {
  const { t } = useTranslation();
  const isTeamFull = team.length >= EXPEDITION_TEAM_SIZE;

  return (
    <ul className="expedition-planner__creatures">
      {earned.map((creature) => {
        const talents = getCreatureTalents(creature.key);
        const helpfulTalent = talents.find((talent) => destination.recommendedTalents.includes(talent));
        const shownTalent = helpfulTalent ?? talents[0];
        const order = team.indexOf(creature.key) + 1;
        const isChosen = order > 0;
        const isBlocked = isTeamFull && !isChosen;
        const name = getCreatureName(t, creature.key);
        const talentLabel = t(`garden.talents.${shownTalent}`);

        return (
          <li key={creature.key}>
            <button
              type="button"
              className="expedition-planner__creature"
              data-chosen={isChosen || undefined}
              aria-pressed={isChosen}
              aria-disabled={isBlocked}
              aria-label={`${name}, ${talentLabel}`}
              onClick={() => {
                if (!isBlocked) onToggle(creature.key);
              }}
            >
              {isChosen && <span className="expedition-planner__order" aria-hidden>{order}</span>}
              <GardenSprite element={creature.gardenElement} size={48} animated={isChosen} />
              <span className="expedition-planner__creature-name">{name}</span>
              <span className="expedition-planner__creature-talent" data-helpful={Boolean(helpfulTalent) || undefined}>
                {talentLabel}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
