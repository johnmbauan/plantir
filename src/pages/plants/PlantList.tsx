import { Skeleton, Stack, Text, Button, Tooltip } from "@mantine/core";
import { IconBellOff, IconSun } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { PlantOverview, PlantSnooze } from "@/types";
import { getMoistureBarColor } from "@/constants/plantStatus";
import { capitalizeFirstLetter } from "@/utils/text";
import { formatTimeAgo, MS_PER_HOUR, MS_PER_MINUTE } from "@/utils/time";
import { getBatteryTextColor } from "@/utils/readingColors";
import { getPlantThumbnailUrl } from "@/utils/plantDisplay";
import type { WateringReport } from "@/utils/wateringReport";
import HumidityBar from "@/components/plants/HumidityBar";
import PlantSensorNote from "@/components/plants/PlantSensorNote";
import PlantWateringActions from "@/components/plants/PlantWateringActions";
import FilterChip from "@/components/ui/FilterChip";
import PlantStatusChips from "@/components/plants/PlantStatusChips";
import type { Translate } from "@/i18n/translate";

function BatteryIcon({ percent, size = 15 }: { percent: number; size?: number }) {
  // Inner fill spans x=2.5 → 11.5 (9px wide) inside the battery body
  const fillWidth = (Math.max(0, Math.min(100, percent)) / 100) * 9;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="1" y="5.5" width="11.5" height="5" rx="1.5" />
      <path d="M12.5 7.5 H15 V8.5 H12.5" />
      {fillWidth > 0 && (
        <rect x="2.5" y="7" width={fillWidth} height="2" rx="0.5" fill="currentColor" stroke="none" />
      )}
    </svg>
  );
}

function snoozeTimeLeft(isoString: string, t: Translate): string {
  const diffMs = new Date(isoString).getTime() - Date.now();
  if (diffMs <= 0) return t("plantLeaderboard.expiring");
  const hrs = Math.floor(diffMs / MS_PER_HOUR);
  const mins = Math.floor((diffMs % MS_PER_HOUR) / MS_PER_MINUTE);
  if (hrs >= 1) return t("plantLeaderboard.hoursLeft", { hours: hrs });
  return t("plantLeaderboard.minutesLeft", { minutes: mins });
}

/** Tells whether the person asked to be reminded later, and that time has not come yet. */
function isRemindedLater(snooze: PlantSnooze | undefined): snooze is PlantSnooze {
  return snooze?.reason === "later" && new Date(snooze.snoozedUntil).getTime() > Date.now();
}

/** True when the last reading is older than one reporting interval (or the plant is offline). */
function isReadingStale(plant: PlantOverview): boolean {
  if (plant.statuses.includes("OFFLINE")) return true;
  if (!plant.lastMeasuredAt) return true;
  if (plant.sleepDurationSeconds == null) return false;
  const ageMs = Date.now() - new Date(plant.lastMeasuredAt).getTime();
  return ageMs > plant.sleepDurationSeconds * 1000;
}

interface PlantLeaderboardProps {
  plants: PlantOverview[];
  loading: boolean;
  highlightedPlantId?: number | null;
  snoozesByPlantId: Map<number, PlantSnooze>;
  wateringReportsByPlantId: Map<number, WateringReport>;
  uncalibratedDeviceIds: Set<number>;
  onPlantClick?: (plant: PlantOverview) => void;
  onMarkAsWatered: (plant: PlantOverview) => Promise<void>;
  onUnsnooze: (plantId: number) => Promise<void>;
  onCalibrateSensor: (deviceId: number) => void;
  onShowRestartHelp: (plant: PlantOverview) => void;
  emptyState?: {
    title: string;
    description?: string;
    actionLabel?: string;
    onAction?: () => void;
  };
}

function PlantLeaderboardRow({
  plant,
  index,
  highlighted,
  snooze,
  wateringReport,
  isSensorCalibrated,
  onClick,
  onMarkAsWatered,
  onUnsnooze,
  onCalibrateSensor,
  onShowRestartHelp,
}: {
  plant: PlantOverview;
  index: number;
  highlighted: boolean;
  snooze: PlantSnooze | undefined;
  wateringReport: WateringReport | null;
  isSensorCalibrated: boolean;
  onClick?: () => void;
  onMarkAsWatered: (plant: PlantOverview) => Promise<void>;
  onUnsnooze: (plantId: number) => Promise<void>;
  onCalibrateSensor: (deviceId: number) => void;
  onShowRestartHelp: (plant: PlantOverview) => void;
}) {
  const { t } = useTranslation();
  const barColor = getMoistureBarColor(plant.statuses);
  const timeAgo = formatTimeAgo(plant.lastMeasuredAt, t);
  const readingStale = isReadingStale(plant);
  const thumbUrl = getPlantThumbnailUrl(plant);

  return (
    <div
      id={`plant-row-${plant.id}`}
      className={`leaderboard-row${highlighted ? " leaderboard-row--highlighted" : ""}`}
      style={{ animationDelay: `${index * 70}ms`, cursor: onClick ? "pointer" : undefined }}
      onClick={onClick}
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
            {onClick ? (
              // The click bubbles up to the row, which opens the plant. This button is here so the
              // keyboard and screen readers can open it too.
              <button type="button" className="leaderboard-name leaderboard-name--button">
                {plant.name}
              </button>
            ) : (
              <span className="leaderboard-name">{plant.name}</span>
            )}
            {plant.isOutdoor && (
              <Tooltip label={t("plantLeaderboard.outdoorPlant")} withArrow>
                <span className="leaderboard-outdoor" role="img" aria-label={t("plantLeaderboard.outdoorPlant")} onClick={(e) => e.stopPropagation()}>
                  <IconSun size={14} color="var(--terracotta-500)" />
                </span>
              </Tooltip>
            )}
          </span>
          {plant.species && (
            <Text size="xs" c="dimmed" lh={1.3}>
              {capitalizeFirstLetter(
                plant.species.displayName ?? plant.species.scientificName ?? plant.species.sourceSpeciesId,
              )}
            </Text>
          )}
          {plant.batteryPercent != null && (
            <span
              className="leaderboard-battery"
              style={{ color: getBatteryTextColor(plant.batteryPercent) }}
            >
              <BatteryIcon percent={plant.batteryPercent} />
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
              label={t("plantLeaderboard.snoozedWithTime", { timeLeft: snoozeTimeLeft(snooze.snoozedUntil, t) })}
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
          isSensorCalibrated={isSensorCalibrated}
          onCalibrate={onCalibrateSensor}
          onShowRestartHelp={onShowRestartHelp}
        />
      </div>

      <div className="leaderboard-meta">
        <span className="leaderboard-pct">
          {plant.humidityPercent != null ? `${plant.humidityPercent}%` : "—"}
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

export default function PlantList({
  plants,
  loading,
  highlightedPlantId = null,
  snoozesByPlantId,
  wateringReportsByPlantId,
  uncalibratedDeviceIds,
  onPlantClick,
  onMarkAsWatered,
  onUnsnooze,
  onCalibrateSensor,
  onShowRestartHelp,
  emptyState,
}: PlantLeaderboardProps) {
  const { t } = useTranslation();

  if (loading) {
    return (
      <Stack gap="sm">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} height={64} radius="md" />
        ))}
      </Stack>
    );
  }

  if (plants.length === 0) {
    return (
      <Stack align="center" gap={4} mt="xl">
        <Text ta="center" className="card-title">
          {emptyState?.title ?? t("plantLeaderboard.noPlantsFound")}
        </Text>
        {emptyState?.description && (
          <Text ta="center" c="dimmed" size="sm">
            {emptyState.description}
          </Text>
        )}
        {emptyState?.actionLabel && emptyState.onAction && (
          <Button variant="subtle" onClick={emptyState.onAction}>
            {emptyState.actionLabel}
          </Button>
        )}
      </Stack>
    );
  }

  return (
    <div className="leaderboard">
      {plants.map((plant, index) => (
        <PlantLeaderboardRow
          key={plant.id}
          plant={plant}
          index={index}
          highlighted={plant.id === highlightedPlantId}
          snooze={snoozesByPlantId.get(plant.id)}
          wateringReport={wateringReportsByPlantId.get(plant.id) ?? null}
          isSensorCalibrated={plant.deviceId == null || !uncalibratedDeviceIds.has(plant.deviceId)}
          onClick={onPlantClick ? () => onPlantClick(plant) : undefined}
          onMarkAsWatered={onMarkAsWatered}
          onUnsnooze={onUnsnooze}
          onCalibrateSensor={onCalibrateSensor}
          onShowRestartHelp={onShowRestartHelp}
        />
      ))}
    </div>
  );
}
