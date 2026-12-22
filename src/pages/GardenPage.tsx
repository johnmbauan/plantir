import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Modal, Text, Title } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import CreatureProfile from "@/components/Garden/CreatureProfile";
import ExpeditionJournal from "@/components/Garden/ExpeditionJournal";
import ExpeditionPlanner from "@/components/Garden/ExpeditionPlanner";
import MissionHelpModal from "@/components/Garden/MissionHelpModal";
import GardenLatestStory from "@/components/Garden/GardenLatestStory";
import GardenMissionBar from "@/components/Garden/GardenMissionBar";
import GardenNextVisitors from "@/components/Garden/GardenNextVisitors";
import GardenSection from "@/components/Garden/GardenSection";
import ReturnSequence from "@/components/Garden/ReturnSequence";
import "@/components/Garden/GardenMissionBar.css";
import { expeditionsForCreature, useSanctuaryState } from "@/components/Garden/useSanctuaryState";
import { useGardenState } from "@/components/Garden/useGardenState";
import type { AchievementKey } from "@/constants/achievements";
import { EXPEDITION_TEAM_SIZE, FIRST_OUTING_ID, type DurationKey } from "@/constants/expeditions";
import {
  cancelExpedition,
  departExpedition,
  markIntroCompleted,
  welcomeExpedition,
} from "@/services/expeditionService";
import { getErrorMessage } from "@/utils/error";
import { joinNamesAsList } from "@/utils/text";
import "./GardenPage.css";

/** Shows the Garden: the scene across the page, the next creatures that could visit, and the latest story. */
export default function GardenPage() {
  const { t } = useTranslation();
  const garden = useGardenState();
  const sanctuary = useSanctuaryState();
  const [panel, setPanel] = useState<"none" | "map" | "journal">("none");
  const [helpOpen, setHelpOpen] = useState(false);
  const [selectedKey, setSelectedKey] = useState<AchievementKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [plannedTeam, setPlannedTeam] = useState<AchievementKey[]>([]);
  const isWideScreen = useMediaQuery("(min-width: 62em)");
  const sceneRef = useRef<HTMLDivElement>(null);
  const isPlanning = panel === "map";
  const isPlanningBesideScene = isPlanning && isWideScreen;

  // Brings the scene and the planner beside it into view once the planner has taken its place.
  useEffect(() => {
    if (isPlanningBesideScene) sceneRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }, [isPlanningBesideScene]);

  const canSendTeam = garden.earned.length >= EXPEDITION_TEAM_SIZE;
  const showIntro = Boolean(
    garden.earned.length > 0 &&
      sanctuary.state?.sanctuary &&
      !sanctuary.state.sanctuary.intro_completed,
  );

  const readyExpedition = sanctuary.openExpedition?.status === "ready" ? sanctuary.openExpedition : null;
  const activeExpedition = sanctuary.openExpedition?.status === "active" ? sanctuary.openExpedition : null;

  const selectedDefinition = useMemo(
    () => garden.allDefinitions.find((item) => item.key === selectedKey) ?? null,
    [garden.allDefinitions, selectedKey],
  );
  const selectedEarned = useMemo(
    () => garden.earned.find((item) => item.key === selectedKey) ?? null,
    [garden.earned, selectedKey],
  );

  async function handleDepart(destinationId: string, duration: DurationKey, team: AchievementKey[]) {
    setBusy(true);
    try {
      await departExpedition(destinationId, duration, team);
      await sanctuary.refresh();
      closePlanner();
    } catch (err) {
      notifications.show({ color: "red", title: t("common.error"), message: getErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  async function handleWelcome() {
    if (!readyExpedition) return;
    setBusy(true);
    try {
      await welcomeExpedition(readyExpedition.id);
      await sanctuary.refresh();
    } catch (err) {
      notifications.show({ color: "red", title: t("common.error"), message: getErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    if (!activeExpedition) return;
    setBusy(true);
    try {
      await cancelExpedition(activeExpedition.id);
      await sanctuary.refresh();
      setCancelOpen(false);
    } catch (err) {
      notifications.show({ color: "red", title: t("common.error"), message: getErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  async function handleIntro(startOuting: boolean) {
    if (garden.earned.length === 0) return;
    await markIntroCompleted();
    if (startOuting && canSendTeam) {
      const firstTeam = garden.earned.slice(0, EXPEDITION_TEAM_SIZE).map((item) => item.key);
      await departExpedition(FIRST_OUTING_ID, "instant", firstTeam);
    }
    await sanctuary.refresh();
  }

  function handleSelect(key: AchievementKey) {
    const earned = garden.earned.some((item) => item.key === key);
    const traveling = sanctuary.travelingKeys.includes(key);
    if (traveling) {
      setPanel("none");
      return;
    }
    if (!earned) return;
    setSelectedKey(key);
    setPanel("none");
  }

  function togglePlanner() {
    if (isPlanning) {
      closePlanner();
      return;
    }
    setPanel("map");
  }

  function closePlanner() {
    setPanel("none");
    setPlannedTeam([]);
  }

  function openJournal() {
    setPanel("journal");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="garden-page">
      <div className="garden-page__inner">
        <div className="garden-page__header">
          <div>
            <Title order={2}>{t("garden.title")}</Title>
            {!garden.loading && (
              <Text c="dimmed" mt={4}>
                {t("garden.tierCaption", { name: t(garden.tier.nameKey), tagline: t(garden.tier.taglineKey) })}{" "}
                {t("garden.residents", { count: garden.earned.length })}
              </Text>
            )}
          </div>
          <div className="garden-page__tools">
            <Button variant="light" onClick={() => setPanel((current) => (current === "journal" ? "none" : "journal"))}>
              {t("garden.openJournal")}
            </Button>
            {!activeExpedition && !readyExpedition && (
              <>
                {!canSendTeam && (
                  <Text size="sm" c="dimmed" maw={260}>
                    {t("garden.mapLocked")}
                  </Text>
                )}
                <Button
                  className="garden-page__send"
                  variant="filled"
                  onClick={togglePlanner}
                  disabled={!canSendTeam}
                >
                  {t("garden.openMap")}
                </Button>
              </>
            )}
          </div>
        </div>

        <div className="garden-page__notices">
          {activeExpedition && (
            <GardenMissionBar
              expedition={activeExpedition}
              earned={garden.earned}
              cancelOpen={cancelOpen}
              busy={busy}
              onAskCancel={() => setCancelOpen(true)}
              onConfirmCancel={() => void handleCancel()}
              onKeepGoing={() => setCancelOpen(false)}
              onOpenHelp={() => setHelpOpen(true)}
            />
          )}

          {readyExpedition && (
            <ReturnSequence expedition={readyExpedition} onWelcome={handleWelcome} busy={busy} />
          )}

          {panel === "journal" && sanctuary.state && (
            <ExpeditionJournal
              expeditions={sanctuary.state.expeditions}
              discoveries={sanctuary.state.discoveries}
              onClose={() => setPanel("none")}
            />
          )}

        </div>
      </div>

      <div
        ref={sceneRef}
        className={`garden-page__scene${isPlanningBesideScene ? " garden-page__scene--planning" : ""}`}
      >
        <div className="garden-page__scene-picture">
          <GardenSection
            loading={garden.loading}
            earned={garden.earned}
            tier={garden.tier}
            newlyUnlockedKeys={garden.newlyUnlockedKeys}
            travelingKeys={sanctuary.travelingKeys}
            gatheringKeys={isPlanningBesideScene ? plannedTeam : []}
            onSelectCreature={handleSelect}
          />
          {isPlanningBesideScene && plannedTeam.length > 0 && (
            <p className="garden-page__gate-note" aria-live="polite">
              {t("garden.planner.gathered", {
                count: plannedTeam.length,
                names: joinNamesAsList(plannedTeam.map((key) => t(`garden.creatures.${key}.name`)), t("common.and")),
              })}
            </p>
          )}
        </div>
        {isPlanningBesideScene && (
          <ExpeditionPlanner
            layout="panel"
            earned={garden.earned}
            visualStage={garden.tier.visualStage}
            team={plannedTeam}
            onTeamChange={setPlannedTeam}
            busy={busy}
            onDepart={handleDepart}
            onClose={closePlanner}
            onOpenHelp={() => setHelpOpen(true)}
          />
        )}
      </div>

      <Modal
        opened={isPlanning && !isWideScreen}
        onClose={closePlanner}
        fullScreen
        withCloseButton={false}
        padding={0}
        transitionProps={{ duration: 0 }}
        aria-labelledby="expedition-planner-title"
      >
        <ExpeditionPlanner
          layout="steps"
          earned={garden.earned}
          visualStage={garden.tier.visualStage}
          team={plannedTeam}
          onTeamChange={setPlannedTeam}
          busy={busy}
          onDepart={handleDepart}
          onClose={closePlanner}
          onOpenHelp={() => setHelpOpen(true)}
        />
      </Modal>

      <div className="garden-page__inner garden-page__below">
        {!garden.loading && <GardenNextVisitors allDefinitions={garden.allDefinitions} earned={garden.earned} />}
        {sanctuary.state && (
          <GardenLatestStory expeditions={sanctuary.state.expeditions} earned={garden.earned} onReadStory={openJournal} />
        )}
      </div>

      <MissionHelpModal
        opened={showIntro || helpOpen}
        mode={showIntro ? "intro" : "help"}
        onClose={() => {
          if (showIntro) void handleIntro(false);
          else setHelpOpen(false);
        }}
        onStartFirst={showIntro && canSendTeam ? () => handleIntro(true) : undefined}
      />

      {selectedKey && selectedDefinition && selectedEarned && sanctuary.state && (
        <CreatureProfile
          creatureKey={selectedKey}
          definition={selectedDefinition}
          earned={selectedEarned}
          bond={sanctuary.state.bonds.find((row) => row.achievement_key === selectedKey) ?? null}
          events={sanctuary.state.events.filter((row) => row.achievement_key === selectedKey)}
          discoveries={sanctuary.state.discoveries}
          history={expeditionsForCreature(sanctuary.state.expeditions, selectedKey)}
          visualStage={garden.tier.visualStage}
          onClose={() => setSelectedKey(null)}
        />
      )}
    </div>
  );
}
