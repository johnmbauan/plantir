import { useCallback, useEffect, useMemo, useState } from "react";
import { Stack } from "@mantine/core";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { PlantStatus } from "@/types";
import PlantFilterBar from "./PlantFilterBar";
import PlantList from "./PlantList";
import WeatherWidget from "./WeatherWidget";
import OnboardingChecklist from "./OnboardingChecklist";
import { getPlantCountsByStatus } from "@/constants/plantStatus";
import { buildPlantPagePath } from "@/constants/routes";
import { recordDashboardVisitAndToastUnlocks } from "@/services/achievementService";
import { usePlantsOverview } from "@/components/plants/usePlantsOverview";
import { usePlantDialog } from "@/components/plants/usePlantDialog";
import PlantActionDialogs from "@/components/plants/PlantActionDialogs";
import {
  DEFAULT_PLANTS_SORT,
  readPlantsSort,
  sortPlantsBy,
  writePlantsSort,
  type PlantsSort,
} from "./plantsSort";
import { getWateringReportsByPlantId } from "@/utils/wateringReport";
import { usePlantsPageAddress } from "./usePlantsPageAddress";

/** Shows the weather, the getting-started list and the plants with their filters and dialogs. */
export default function PlantsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    plants,
    readingsByPlantId,
    snoozesByPlantId,
    calibrationDueByDeviceId,
    loadState,
    refreshing,
    refresh,
    markAsWatered,
    unsnooze,
  } = usePlantsOverview();
  const { currentDialog, lastDialogByKind, openDialog, closeDialog } = usePlantDialog();
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<PlantsSort>(readPlantsSort);

  const loading = loadState === "loading";

  const openAddPlantForm = useCallback(() => {
    openDialog({ kind: "addPlant" });
  }, [openDialog]);

  const {
    highlightedPlantId,
    activeFilter,
    setActiveFilter,
    isLocationSetupRequested,
    clearLocationSetupRequest,
  } = usePlantsPageAddress({
    isLoading: loading,
    plants,
    onAddPlantRequested: openAddPlantForm,
    onHighlightEnded: () => setSearch(""),
  });

  function toggleFilter(status: PlantStatus) {
    setActiveFilter(activeFilter === status ? "all" : status);
  }

  const changeSort = useCallback((sort: PlantsSort) => {
    setSortBy(sort);
    writePlantsSort(sort);
  }, []);

  useEffect(() => {
    void recordDashboardVisitAndToastUnlocks();
  }, []);

  const counts = useMemo(() => getPlantCountsByStatus(plants), [plants]);

  const visible = useMemo(() => {
    const filtered = plants.filter((p) => {
      const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase());
      const matchesFilter = activeFilter === "all" || p.statuses.includes(activeFilter);
      return p.id === highlightedPlantId || (matchesSearch && matchesFilter);
    });

    return sortPlantsBy(filtered, sortBy);
  }, [plants, search, activeFilter, sortBy, highlightedPlantId]);

  const wateringReportsByPlantId = useMemo(
    () => getWateringReportsByPlantId(plants, snoozesByPlantId, readingsByPlantId),
    [plants, snoozesByPlantId, readingsByPlantId],
  );

  const emptyState = useMemo(() => {
    if (loadState === "failed") {
      return {
        title: t("dashboard.loadFailed.title"),
        description: t("dashboard.loadFailed.description"),
        actionLabel: t("dashboard.loadFailed.retry"),
        onAction: () => void refresh(),
      };
    }

    if (plants.length === 0) {
      return {
        title: t("dashboard.empty.noPlantsTitle"),
        description: t("dashboard.empty.noPlantsDescription"),
        actionLabel: t("dashboard.empty.addFirstPlant"),
        onAction: openAddPlantForm,
      };
    }

    if (visible.length === 0) {
      return {
        title: t("dashboard.empty.noMatchTitle"),
        description: t("dashboard.empty.noMatchDescription"),
        actionLabel: t("dashboard.empty.resetFilters"),
        onAction: () => {
          setSearch("");
          setActiveFilter("all");
          changeSort(DEFAULT_PLANTS_SORT);
        },
      };
    }

    return undefined;
  }, [loadState, refresh, plants.length, visible.length, openAddPlantForm, setActiveFilter, changeSort, t]);

  return (
    <Stack gap="lg">
      <WeatherWidget
        locationSetupPrompt={isLocationSetupRequested}
        onLocationSet={clearLocationSetupRequest}
      />
      <OnboardingChecklist />
      <PlantFilterBar
        counts={counts}
        activeFilter={activeFilter}
        search={search}
        sortBy={sortBy}
        refreshing={refreshing}
        onToggleFilter={toggleFilter}
        onSearchChange={setSearch}
        onSortChange={changeSort}
        onRefresh={() => void refresh()}
        onAddPlant={openAddPlantForm}
      />
      <PlantList
        plants={visible}
        loading={loading}
        highlightedPlantId={highlightedPlantId}
        snoozesByPlantId={snoozesByPlantId}
        wateringReportsByPlantId={wateringReportsByPlantId}
        calibrationDueByDeviceId={calibrationDueByDeviceId}
        onPlantClick={(plant) => navigate(buildPlantPagePath(plant.id))}
        onCalibrateSensor={(deviceId) => openDialog({ kind: "calibrateSensor", deviceId })}
        onShowRestartHelp={(plant) => openDialog({ kind: "restartSensor", plant })}
        onMarkAsWatered={markAsWatered}
        onUnsnooze={unsnooze}
        emptyState={emptyState}
      />
      <PlantActionDialogs
        currentDialog={currentDialog}
        lastDialogByKind={lastDialogByKind}
        onOpenDialog={openDialog}
        onClose={closeDialog}
        onPlantsChanged={() => void refresh()}
      />
    </Stack>
  );
}
