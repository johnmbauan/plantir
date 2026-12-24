import { useMemo } from "react";
import { Skeleton, Stack } from "@mantine/core";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { PLANTS_PATH } from "@/constants/routes";
import { usePlantsOverview } from "@/components/plants/usePlantsOverview";
import { usePlantDialog } from "@/components/plants/usePlantDialog";
import PlantActionDialogs from "@/components/plants/PlantActionDialogs";
import PlantPageSummary from "@/pages/plant/PlantPageSummary";
import PlantHistorySection from "@/pages/plant/PlantHistorySection";
import PlantCareSection from "@/pages/plant/PlantCareSection";
import PlantSensorSection from "@/pages/plant/PlantSensorSection";
import PlantNotShownMessage, { BackLink } from "@/pages/plant/PlantNotShownMessage";
import { getWateringReportsByPlantId } from "@/utils/wateringReport";
import "@/pages/plant/PlantPage.css";

/**
 * Shows one plant on its own page: its state, what to do about it now, its moisture over time,
 * how to look after it and its sensor. The plant stays up to date while the page is open.
 * The plant is edited and deleted in dialogs over the page.
 */
export default function PlantPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const plantId = Number(useParams().plantId);
  const {
    plants,
    snoozesByPlantId,
    readingsByPlantId,
    calibrationDueByDeviceId,
    loadState,
    refresh,
    markAsWatered,
    unsnooze,
  } = usePlantsOverview();
  const { currentDialog, lastDialogByKind, openDialog, closeDialog } = usePlantDialog();
  const backToPlants = <BackLink to={PLANTS_PATH} label={t("plantPage.backToPlants")} />;
  const plant = plants.find((candidate) => candidate.id === plantId) ?? null;
  const wateringReport = useMemo(
    () => (plant ? getWateringReportsByPlantId([plant], snoozesByPlantId, readingsByPlantId).get(plant.id) ?? null : null),
    [plant, snoozesByPlantId, readingsByPlantId],
  );

  if (loadState === "loading") {
    return (
      <div className="plant-page" aria-busy="true">
        {backToPlants}
        <div className="plant-page__summary">
          <Skeleton className="plant-page__photo" />
          <Stack gap="sm" style={{ flex: 1 }}>
            <Skeleton h={40} w="60%" />
            <Skeleton h={20} w="40%" />
            <Skeleton h={24} w="80%" />
          </Stack>
        </div>
        <Skeleton h={360} radius="md" />
      </div>
    );
  }

  if (loadState === "failed") {
    return <PlantNotShownMessage reason="loadFailed" onRetry={() => void refresh()} />;
  }

  if (!plant) {
    return <PlantNotShownMessage reason="notFound" />;
  }

  const calibrationDueReason = plant.deviceId == null ? null : (calibrationDueByDeviceId.get(plant.deviceId) ?? null);
  const openCalibration = (deviceId: number) => openDialog({ kind: "calibrateSensor", deviceId });
  const openPlantForm = () => openDialog({ kind: "editPlant", plant });

  return (
    <div className="plant-page">
      {backToPlants}
      <PlantPageSummary
        plant={plant}
        wateringReport={wateringReport}
        calibrationDueReason={calibrationDueReason}
        onEdit={openPlantForm}
        onMarkAsWatered={markAsWatered}
        onUndoWatering={unsnooze}
        onCalibrateSensor={openCalibration}
        onShowRestartHelp={(thePlant) => openDialog({ kind: "restartSensor", plant: thePlant })}
      />
      {plant.deviceId != null && <PlantHistorySection plant={plant} />}
      <div className="plant-page__cards">
        <PlantCareSection plant={plant} onChooseSpecies={openPlantForm} />
        <PlantSensorSection plant={plant} onCalibrateSensor={openCalibration} />
      </div>
      <PlantActionDialogs
        currentDialog={currentDialog}
        lastDialogByKind={lastDialogByKind}
        onOpenDialog={openDialog}
        onClose={closeDialog}
        onPlantsChanged={() => void refresh()}
        onPlantDeleted={() => navigate(PLANTS_PATH)}
      />
    </div>
  );
}
