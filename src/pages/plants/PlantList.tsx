import { Skeleton, Stack, Text, Button } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { PlantOverview, PlantSnooze } from "@/types";
import type { CalibrationDueReason } from "@/utils/device";
import type { WateringReport } from "@/utils/wateringReport";
import PlantListRow from "./PlantListRow";
import "./PlantList.css";

/** Holds the plants to list, what is known about their reminders and sensors, and the row actions. */
interface PlantListProps {
  plants: PlantOverview[];
  loading: boolean;
  highlightedPlantId?: number | null;
  snoozesByPlantId: Map<number, PlantSnooze>;
  wateringReportsByPlantId: Map<number, WateringReport>;
  /** Why each sensor that needs calibrating needs it, keyed by sensor id. */
  calibrationDueByDeviceId: Map<number, CalibrationDueReason>;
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

/** Lists the plants, or shows loading rows or an empty state when there are none to list. */
export default function PlantList({
  plants,
  loading,
  highlightedPlantId = null,
  snoozesByPlantId,
  wateringReportsByPlantId,
  calibrationDueByDeviceId,
  onPlantClick,
  onMarkAsWatered,
  onUnsnooze,
  onCalibrateSensor,
  onShowRestartHelp,
  emptyState,
}: PlantListProps) {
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
        <PlantListRow
          key={plant.id}
          plant={plant}
          index={index}
          isHighlighted={plant.id === highlightedPlantId}
          snooze={snoozesByPlantId.get(plant.id)}
          wateringReport={wateringReportsByPlantId.get(plant.id) ?? null}
          calibrationDueReason={plant.deviceId == null ? null : (calibrationDueByDeviceId.get(plant.deviceId) ?? null)}
          onOpen={onPlantClick ? () => onPlantClick(plant) : undefined}
          onMarkAsWatered={onMarkAsWatered}
          onUnsnooze={onUnsnooze}
          onCalibrateSensor={onCalibrateSensor}
          onShowRestartHelp={onShowRestartHelp}
        />
      ))}
    </div>
  );
}
