import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { PlantOverview } from "@/types";
import { formatDuration } from "@/utils/time";
import type { WateringReport } from "@/utils/wateringReport";
import type { Translate } from "@/i18n/translate";
import "./PlantWateringActions.css";

interface PlantWateringActionsProps {
  plant: PlantOverview;
  wateringReport: WateringReport | null;
  onMarkAsWatered: (plant: PlantOverview) => Promise<void>;
  onUndo: (plantId: number) => Promise<void>;
  /** Says next to the button what reporting a watering does. The plant page has room for it; the list has not. */
  isHintShown?: boolean;
}

/** Says that the watering is saved, and when the sensor can confirm it. */
function getWaitingText({ lastMeasuredAt, sleepDurationSeconds }: PlantOverview, t: Translate): string {
  const remainingMs = lastMeasuredAt
    ? new Date(lastMeasuredAt).getTime() + (sleepDurationSeconds ?? 0) * 1000 - Date.now()
    : 0;

  return remainingMs > 0
    ? t("plantLeaderboard.waiting", { duration: formatDuration(remainingMs, t) })
    : t("plantLeaderboard.waitingAnyMoment");
}

/**
 * Lets the person say that they watered a thirsty plant, and undo that.
 * It shows nothing for other plants, or when the sensor is offline and cannot confirm a watering.
 */
export default function PlantWateringActions({
  plant,
  wateringReport,
  onMarkAsWatered,
  onUndo,
  isHintShown = false,
}: PlantWateringActionsProps) {
  const { t } = useTranslation();
  const noteId = useId();
  const [saving, setSaving] = useState(false);
  const wasSavingRef = useRef(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Saving replaces the button that was pressed, so the keyboard focus moves to the one that took its place.
  useEffect(() => {
    if (wasSavingRef.current && !saving) buttonRef.current?.focus({ preventScroll: true });
    wasSavingRef.current = saving;
  }, [saving]);

  if (!plant.statuses.includes("WATERING_NEEDED") || plant.statuses.includes("OFFLINE")) return null;

  async function save(change: Promise<void>) {
    setSaving(true);
    await change;
    setSaving(false);
  }

  /** Adds the plant to the label, because every thirsty plant has the same buttons. */
  const getLabelWithPlant = (label: string) =>
    t("plantLeaderboard.forPlant", { action: label, name: plant.name });

  return (
    // A click anywhere else on the row opens the plant.
    <div className="leaderboard-watering" onClick={(event) => event.stopPropagation()}>
      {wateringReport === "waiting" ? (
        <>
          <span id={noteId}>{getWaitingText(plant, t)}</span>
          <button
            ref={buttonRef}
            type="button"
            className="leaderboard-undo"
            aria-label={getLabelWithPlant(t("plantLeaderboard.undo"))}
            aria-describedby={noteId}
            disabled={saving}
            onClick={() => void save(onUndo(plant.id))}
          >
            {t("plantLeaderboard.undo")}
          </button>
        </>
      ) : (
        <>
          <Button
            ref={buttonRef}
            className="leaderboard-watered"
            size="xs"
            color="blue"
            aria-label={getLabelWithPlant(t("plantLeaderboard.watered"))}
            aria-describedby={isHintShown && wateringReport !== "unnoticed" ? noteId : undefined}
            disabled={saving}
            onClick={() => void save(onMarkAsWatered(plant))}
          >
            {t("plantLeaderboard.watered")}
          </Button>
          {wateringReport === "unnoticed" && <span>{t("plantLeaderboard.unnoticed")}</span>}
          {isHintShown && wateringReport !== "unnoticed" && <span id={noteId}>{t("plantLeaderboard.wateredHint")}</span>}
        </>
      )}
    </div>
  );
}
