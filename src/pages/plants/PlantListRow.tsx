import { Text, Tooltip } from "@mantine/core";
import { IconBellOff } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { PlantOverview, PlantSnooze } from "@/types";
import type { CalibrationDueReason } from "@/utils/device";
import { getMoistureBarColor } from "@/constants/plantStatus";
import { capitalizeFirstLetter } from "@/utils/text";
import { formatTimeAgo } from "@/utils/time";
import { getBatteryTextColor } from "@/utils/readingColors";
import { getPlantThumbnailUrl, getSpeciesName } from "@/utils/plantDisplay";
import type { WateringReport } from "@/utils/wateringReport";
import HumidityBar from "@/components/plants/HumidityBar";
import PlantSensorNote from "@/components/plants/PlantSensorNote";
import PlantWateringActions from "@/components/plants/PlantWateringActions";
import FilterChip from "@/components/ui/FilterChip";
import PlantStatusChips from "@/components/plants/PlantStatusChips";
import OutdoorPlantIcon from "@/components/plants/OutdoorPlantIcon";
import IconBattery from "@/components/ui/icons/IconBattery";
import { getSnoozeTimeLeftLabel, isReadingStale, isRemindedLater } from "./plantRowStatus";

/** Holds one plant of the list and what the row needs to know about its sensor and reminders. */
export interface PlantListRowProps {
  plant: PlantOverview;
  /** Holds where the row sits in the list, which staggers its entrance animation. */
  index: number;
  isHighlighted: boolean;
  snooze: PlantSnooze | undefined;
  wateringReport: WateringReport | null;
  /** Why the plant's sensor should be calibrated, or null when it needs no calibration. */
  calibrationDueReason: CalibrationDueReason | null;
  /** Opens the plant. Without it the row cannot be opened. */
  onOpen?: () => void;
  onMarkAsWatered: (plant: PlantOverview) => Promise<void>;
  onUnsnooze: (plantId: number) => Promise<void>;
  onCalibrateSensor: (deviceId: number) => void;
  onShowRestartHelp: (plant: PlantOverview) => void;
}

/**
 * Shows one plant of the list: its photo, name, species and battery, its moisture bar with status
 * chips and watering actions, and when its sensor last reported.
 */
export default function PlantListRow({
  plant,
  index,
  isHighlighted,
  snooze,
  wateringReport,
  calibrationDueReason,
  onOpen,
  onMarkAsWatered,
  onUnsnooze,
  onCalibrateSensor,
  onShowRestartHelp,
}: PlantListRowProps) {
  const { t } = useTranslation();
  const barColor = getMoistureBarColor(plant.statuses);
  const timeAgo = formatTimeAgo(plant.lastMeasuredAt, t);
  const readingStale = isReadingStale(plant);
  const thumbUrl = getPlantThumbnailUrl(plant);
  const speciesName = getSpeciesName(plant);

  return (
    <div
      id={`plant-row-${plant.id}`}
      className={`leaderboard-row${isHighlighted ? " leaderboard-row--highlighted" : ""}`}
      style={{ animationDelay: `${index * 70}ms`, cursor: onOpen ? "pointer" : undefined }}
      onClick={onOpen}
    >
      <div className="leaderboard-info">
        <div className="leaderboard-avatar">
          {thumbUrl ? (
            <img src={thumbUrl} alt={plant.name} />
          ) : (
            "🪴"
          )}
        </div>
        <div className="leaderboard-name-group">
          <span className="leaderboard-name-row">
            {onOpen ? (
              // The click bubbles up to the row, which opens the plant. This button is here so the
              // keyboard and screen readers can open it too.
              <button type="button" className="leaderboard-name leaderboard-name--button">
                {plant.name}
              </button>
            ) : (
              <span className="leaderboard-name">{plant.name}</span>
            )}
            {plant.isOutdoor && (
              <OutdoorPlantIcon size={14} className="leaderboard-outdoor" />
            )}
          </span>
          {speciesName && (
            <Text size="xs" c="dimmed" lh={1.3}>
              {capitalizeFirstLetter(speciesName)}
            </Text>
          )}
          {plant.batteryPercent != null && (
            <span
              className="leaderboard-battery"
              style={{ color: getBatteryTextColor(plant.batteryPercent) }}
            >
              <IconBattery size={15} percent={plant.batteryPercent} />
              {plant.batteryPercent}%
            </span>
          )}
        </div>
      </div>

      <div className="leaderboard-track-wrapper">
        <div className="leaderboard-track-row">
          <HumidityBar
            humidityPercent={plant.humidityPercent}
            threshold={plant.minHumidityThreshold}
            barColor={barColor}
            animationDelay={`${index * 70}ms`}
            style={{ flex: 1 }}
          />
        </div>

        <div className="leaderboard-badges-row">
          <PlantStatusChips statuses={plant.statuses} />
          {isRemindedLater(snooze) && (
            <FilterChip
              variant="snooze"
              icon={<IconBellOff size={12} />}
              label={t("plantLeaderboard.snoozedWithTime", { timeLeft: getSnoozeTimeLeftLabel(snooze.snoozedUntil, t) })}
              rightSection={
                <Tooltip label={t("plantLeaderboard.removeSnooze")} withArrow position="top">
                  <button
                    type="button"
                    className="leaderboard-unsnooze touch-target"
                    aria-label={t("plantLeaderboard.removeSnooze")}
                    onClick={(e) => {
                      e.stopPropagation();
                      void onUnsnooze(plant.id);
                    }}
                  >
                    ×
                  </button>
                </Tooltip>
              }
            />
          )}
          <PlantWateringActions
            plant={plant}
            wateringReport={wateringReport}
            onMarkAsWatered={onMarkAsWatered}
            onUndo={onUnsnooze}
          />
        </div>

        <PlantSensorNote
          plant={plant}
          calibrationDueReason={calibrationDueReason}
          onCalibrate={onCalibrateSensor}
          onShowRestartHelp={onShowRestartHelp}
        />
      </div>

      <div className="leaderboard-meta">
        <span className="leaderboard-pct">
          {plant.humidityPercent != null ? `${plant.humidityPercent}%` : t("common.emDash")}
        </span>
        {timeAgo && (
          <span className={`leaderboard-time${readingStale ? " leaderboard-time--stale" : ""}`}>
            {timeAgo}
          </span>
        )}
      </div>
    </div>
  );
}
