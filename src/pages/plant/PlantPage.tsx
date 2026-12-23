import { useMemo } from "react";
import { Button, Skeleton, Stack } from "@mantine/core";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { PLANTS_PATH } from "@/constants/routes";
import { usePlantsOverview } from "@/components/plants/usePlantsOverview";
import { usePlantDialog } from "@/components/plants/usePlantDialog";
import PlantActionDialogs from "@/components/plants/PlantActionDialogs";
import PlantPageSummary from "@/pages/plant/PlantPageSummary";
import PlantMoistureSection from "@/pages/plant/PlantMoistureSection";
import PlantCareSection from "@/pages/plant/PlantCareSection";
import PlantSensorSection from "@/pages/plant/PlantSensorSection";
import PlantPageMessage, { BackLink } from "@/pages/plant/PlantPageMessage";
import { getWateringReportsByPlantId } from "@/utils/wateringReport";
import "@/pages/plants/PlantsPage.css";
import "@/pages/plant/PlantPage.css";

/**
 * Shows one plant on its own page: its state, what to do about it now, its moisture over time,
 * how to look after it and its sensor. The plant stays up to date while the page is open.
 */
export default function PlantPage() {
  const { t } = useTranslation();
  const plantId = Number(useParams().plantId);
  const {
    plants,
    snoozesByPlantId,
    readingsByPlantId,
    uncalibratedDeviceIds,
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
    return (
      <PlantPageMessage
        backLink={backToPlants}
        title={t("plantPage.loadFailedTitle")}
        description={t("plantPage.loadFailedDescription")}
        action={<Button variant="default" onClick={() => void refresh()}>{t("dashboard.loadFailed.retry")}</Button>}
      />
    );
  }

  if (!plant) {
    return (
      <PlantPageMessage
        backLink={backToPlants}
        title={t("plantPage.notFoundTitle")}
        description={t("plantPage.notFoundDescription")}
        action={<Button component={Link} to={PLANTS_PATH} variant="default">{t("notFound.goToPlants")}</Button>}
      />
    );
  }

  const isSensorCalibrated = plant.deviceId == null || !uncalibratedDeviceIds.has(plant.deviceId);
  const openCalibration = (deviceId: number) => openDialog({ kind: "calibrateSensor", deviceId });

  return (
    <div className="plant-page">
      {backToPlants}
      <PlantPageSummary
        plant={plant}
        wateringReport={wateringReport}
        isSensorCalibrated={isSensorCalibrated}
        onMarkAsWatered={markAsWatered}
        onUndoWatering={unsnooze}
        onCalibrateSensor={openCalibration}
        onShowRestartHelp={(thePlant) => openDialog({ kind: "restartSensor", plant: thePlant })}
      />
      {plant.deviceId != null && <PlantMoistureSection plant={plant} />}
      <div className="plant-page__cards">
        <PlantCareSection plant={plant} />
        <PlantSensorSection plant={plant} onCalibrateSensor={openCalibration} />
      </div>
      <PlantActionDialogs
        currentDialog={currentDialog}
        lastDialogByKind={lastDialogByKind}
        onClose={closeDialog}
        onPlantsChanged={() => void refresh()}
      />
    </div>
  );
}
