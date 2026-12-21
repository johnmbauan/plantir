import { useEffect, useRef, useState } from "react";
import { Button } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { EnrichedPlant } from "@/types";
import { isTakenCareOf, type ShelvedPlant } from "@/utils/plantShelves";
import type { RainDay } from "@/utils/rainForecast";

/** Holds what the person can do about a plant. */
export interface PlantCareHandlers {
  onMarkAsWatered: (plant: EnrichedPlant) => Promise<void>;
  onRemindLater: (plant: EnrichedPlant, hours: 24 | 48) => Promise<void>;
  onUndo: (plant: EnrichedPlant) => Promise<void>;
}

interface PlantCareActionsProps extends PlantCareHandlers {
  shelvedPlant: ShelvedPlant;
  rainDay: RainDay | null;
  /** The id of the text about the plant. Screen readers read it with the undo button. */
  conditionId: string;
}

/** Shows what can be done about a plant: water it, wait, undo that, or look after its sensor. */
export default function PlantCareActions({
  shelvedPlant,
  rainDay,
  conditionId,
  onMarkAsWatered,
  onRemindLater,
  onUndo,
}: PlantCareActionsProps) {
  const { t } = useTranslation();
  const { plant } = shelvedPlant;
  const [saving, setSaving] = useState(false);
  const wasSavingRef = useRef(false);
  const firstButtonRef = useRef<HTMLButtonElement>(null);

  // Saving replaces the button that was pressed, so the keyboard focus moves to the one that took its place.
  useEffect(() => {
    if (wasSavingRef.current && !saving) firstButtonRef.current?.focus({ preventScroll: true });
    wasSavingRef.current = saving;
  }, [saving]);

  async function save(change: Promise<void>) {
    setSaving(true);
    await change;
    setSaving(false);
  }

  /** Adds the plant to the label, because every plant on the shelf has the same buttons. */
  const getLabelWithPlant = (label: string) => t("dashboard.actions.forPlant", { action: label, name: plant.name });

  if (plant.statuses.includes("NO_SENSOR") || plant.statuses.includes("OFFLINE")) {
    const [label, address] = plant.statuses.includes("NO_SENSOR")
      ? [t("dashboard.actions.addSensor"), "/plants-center?tab=devices&register=1"]
      : [t("dashboard.actions.seeSensor"), `/plants-center?tab=devices&deviceId=${plant.deviceId}`];

    return (
      <Link className="shelf-plant__link" to={address} aria-label={getLabelWithPlant(label)}>
        {label}
      </Link>
    );
  }

  if (!plant.statuses.includes("WATERING_NEEDED")) return null;

  if (isTakenCareOf(shelvedPlant)) {
    return (
      <button
        ref={firstButtonRef}
        type="button"
        className="shelf-plant__link"
        aria-label={getLabelWithPlant(t("dashboard.actions.undo"))}
        aria-describedby={conditionId}
        disabled={saving}
        onClick={() => void save(onUndo(plant))}
      >
        {t("dashboard.actions.undo")}
      </button>
    );
  }

  const canWaitForRain = plant.is_outdoor && rainDay != null;
  const waitLabel = canWaitForRain ? t("dashboard.actions.waitForRain") : t("dashboard.actions.remindTomorrow");

  return (
    <>
      <Button
        ref={firstButtonRef}
        color="blue"
        aria-label={getLabelWithPlant(t("dashboard.actions.watered"))}
        disabled={saving}
        onClick={() => void save(onMarkAsWatered(plant))}
      >
        {t("dashboard.actions.watered")}
      </Button>
      <button
        type="button"
        className="shelf-plant__link"
        aria-label={getLabelWithPlant(waitLabel)}
        disabled={saving}
        onClick={() => void save(onRemindLater(plant, canWaitForRain && rainDay === "tomorrow" ? 48 : 24))}
      >
        {waitLabel}
      </button>
    </>
  );
}
