import { useState } from "react";
import { ActionIcon, Button, Group, Text } from "@mantine/core";
import { IconChevronLeft, IconX } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { AchievementKey, GardenVisualStage } from "@/constants/achievements";
import {
  EXPEDITION_TEAM_SIZE,
  getAvailableDestinations,
  type DurationKey,
  type ExpeditionDestination,
} from "@domain/gardenCatalog";
import type { EarnedAchievement } from "@/services/achievementService";
import { joinNamesAsList } from "@/utils/text";
import ExpeditionCreaturePicker from "./ExpeditionCreaturePicker";
import ExpeditionGatePreview from "./ExpeditionGatePreview";
import MissionHelpButton from "./MissionHelpButton";
import "./ExpeditionPlanner.css";
import { getCreatureName } from "@/utils/achievementDisplay";

/** Says how the planner is laid out: everything in one panel beside the scene, or one step at a time on a phone. */
export type PlannerLayout = "panel" | "steps";

type PlannerStep = "trail" | "return" | "team";

const PLANNER_STEPS: PlannerStep[] = ["trail", "return", "team"];

/** Holds what the planner needs: its layout, the creatures who can go, the chosen team and what each action does. */
interface Props {
  layout: PlannerLayout;
  earned: EarnedAchievement[];
  visualStage: GardenVisualStage;
  team: AchievementKey[];
  onTeamChange: (team: AchievementKey[]) => void;
  busy?: boolean;
  onDepart: (destinationId: string, duration: DurationKey, team: AchievementKey[]) => Promise<void>;
  onClose: () => void;
  onOpenHelp?: () => void;
}

/**
 * Lets someone send a team on an expedition: choose a trail, when the team comes back, and three companions.
 * - In the panel layout, all three choices show at once beside the scene.
 * - In the steps layout, each choice gets its own screen, for phones.
 */
export default function ExpeditionPlanner({
  layout,
  earned,
  visualStage,
  team,
  onTeamChange,
  busy,
  onDepart,
  onClose,
  onOpenHelp,
}: Props) {
  const { t } = useTranslation();
  const destinations = getAvailableDestinations(earned.length);
  const [destinationId, setDestinationId] = useState(destinations[0]?.id ?? "");
  const destination = destinations.find((item) => item.id === destinationId) ?? destinations[0];
  const [duration, setDuration] = useState<DurationKey>(destination?.durations[0] ?? "laterToday");
  const [stepIndex, setStepIndex] = useState(0);

  function toggleMember(key: AchievementKey) {
    if (team.includes(key)) {
      onTeamChange(team.filter((item) => item !== key));
    } else if (team.length < EXPEDITION_TEAM_SIZE) {
      onTeamChange([...team, key]);
    }
  }

  function chooseDestination(next: ExpeditionDestination) {
    setDestinationId(next.id);
    setDuration(next.durations[0]);
  }

  const isTeamComplete = team.length === EXPEDITION_TEAM_SIZE;
  const canDepart = Boolean(destination) && isTeamComplete && !busy;
  const teamNames = joinNamesAsList(team.map((key) => getCreatureName(t, key)), t("common.and"));

  function depart() {
    if (destination) void onDepart(destination.id, duration, team);
  }

  const header = (
    <div className="expedition-planner__header">
      <div>
        <h2 className="expedition-planner__title" id="expedition-planner-title">{t("garden.openMap")}</h2>
        <Text size="sm" c="dimmed">{t("garden.noFailureNote")}</Text>
      </div>
      <Group gap={4} wrap="nowrap">
        {onOpenHelp && <MissionHelpButton onClick={onOpenHelp} />}
        <ActionIcon variant="subtle" color="gray" size="lg" aria-label={t("common.close")} onClick={onClose}>
          <IconX size={20} />
        </ActionIcon>
      </Group>
    </div>
  );

  if (!destination) {
    return (
      <section className={`expedition-planner expedition-planner--${layout}`} aria-labelledby="expedition-planner-title">
        {header}
        <div className="expedition-planner__body">
          <Text>{t("garden.mapLocked")}</Text>
        </div>
      </section>
    );
  }

  const trailChoice = (
    <fieldset className="expedition-planner__choice">
      <legend className="expedition-planner__legend">{t("garden.planner.trail")}</legend>
      <div className="expedition-planner__trails">
        {destinations.map((item) => {
          const isChosen = item.id === destination.id;
          return (
            <label key={item.id} className="expedition-planner__trail" data-chosen={isChosen || undefined}>
              <input type="radio" name="expedition-trail" checked={isChosen} onChange={() => chooseDestination(item)} />
              <span>
                <span className="expedition-planner__trail-name">{t(`garden.destinations.${item.id}.name`)}</span>
                {isChosen && (
                  <span className="expedition-planner__trail-premise">{t(`garden.destinations.${item.id}.premise`)}</span>
                )}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );

  const returnChoice = (
    <fieldset className="expedition-planner__choice">
      <legend className="expedition-planner__legend">{t("garden.planner.return")}</legend>
      <div className="expedition-planner__returns">
        {destination.durations.map((key) => (
          <label key={key} className="expedition-planner__return" data-chosen={duration === key || undefined}>
            <input type="radio" name="expedition-return" checked={duration === key} onChange={() => setDuration(key)} />
            {t(`garden.durations.${key}`)}
          </label>
        ))}
      </div>
    </fieldset>
  );

  const helpfulTalents = destination.recommendedTalents.map((talent) => t(`garden.talents.${talent}`));
  const teamChoice = (
    <fieldset className="expedition-planner__choice">
      <legend className="expedition-planner__legend">{t("garden.planner.team", { count: team.length })}</legend>
      <Text size="sm" c="dimmed" mb="sm">
        {t("garden.planner.helpsHere", {
          count: helpfulTalents.length,
          talents: joinNamesAsList(helpfulTalents, t("common.and")),
        })}
      </Text>
      <ExpeditionCreaturePicker earned={earned} destination={destination} team={team} onToggle={toggleMember} />
    </fieldset>
  );

  if (layout === "panel") {
    return (
      <section className="expedition-planner expedition-planner--panel" aria-labelledby="expedition-planner-title">
        {header}
        <div className="expedition-planner__body">
          {trailChoice}
          {returnChoice}
          {teamChoice}
        </div>
        <div className="expedition-planner__footer">
          {!isTeamComplete && (
            <Text size="sm" c="dimmed">
              {t("garden.teamIncomplete", { count: EXPEDITION_TEAM_SIZE - team.length })}
            </Text>
          )}
          <Button fullWidth size="md" disabled={!canDepart} loading={busy} onClick={depart}>
            {isTeamComplete ? t("garden.planner.send", { names: teamNames }) : t("garden.depart")}
          </Button>
        </div>
      </section>
    );
  }

  const step = PLANNER_STEPS[stepIndex];
  const isLastStep = stepIndex === PLANNER_STEPS.length - 1;

  return (
    <section className="expedition-planner expedition-planner--steps" aria-labelledby="expedition-planner-title">
      {header}
      <div className="expedition-planner__progress">
        <Text size="sm" fw={700}>
          {t("garden.planner.step", {
            current: stepIndex + 1,
            total: PLANNER_STEPS.length,
            name: t(`garden.planner.steps.${step}`),
          })}
        </Text>
        <div className="expedition-planner__progress-bar" aria-hidden>
          {PLANNER_STEPS.map((item, index) => (
            <span key={item} data-done={index <= stepIndex || undefined} />
          ))}
        </div>
      </div>
      <div className="expedition-planner__body">
        {step === "trail" && trailChoice}
        {step === "return" && returnChoice}
        {step === "team" && (
          <>
            <ExpeditionGatePreview team={team} earned={earned} visualStage={visualStage} />
            {teamChoice}
          </>
        )}
      </div>
      <div className="expedition-planner__footer expedition-planner__footer--steps">
        {stepIndex > 0 && (
          <Button
            variant="default"
            size="md"
            className="expedition-planner__back"
            aria-label={t("common.back")}
            onClick={() => setStepIndex(stepIndex - 1)}
          >
            <IconChevronLeft className="expedition-planner__back-icon" size={20} aria-hidden />
            <span className="expedition-planner__back-label">{t("common.back")}</span>
          </Button>
        )}
        {isLastStep ? (
          <Button size="md" className="expedition-planner__main-action" disabled={!canDepart} loading={busy} onClick={depart}>
            {t("garden.planner.sendTheTeam")}
          </Button>
        ) : (
          <Button size="md" className="expedition-planner__main-action" onClick={() => setStepIndex(stepIndex + 1)}>
            {t("common.next")}
          </Button>
        )}
      </div>
    </section>
  );
}
