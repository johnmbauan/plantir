import { useCallback, useEffect, useMemo, useState } from "react";
import { Stack } from "@mantine/core";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { PlantStatus } from "@/types";
import PlantFilterBar from "./PlantFilterBar";
import PlantList from "./PlantList";
import WeatherWidget from "./WeatherWidget";
import OnboardingChecklist from "./OnboardingChecklist";
import { isPlantStatus } from "@/constants/plantStatus";
import { buildPlantPagePath } from "@/constants/routes";
import { recordDashboardVisit, showUnlockToasts } from "@/services/achievementService";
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
import "./PlantsPage.css";

type PlantsFilter = PlantStatus | "all";

export default function PlantsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    plants,
    readingsByPlantId,
    snoozesByPlantId,
    uncalibratedDeviceIds,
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
  // Links in notifications name the plant they are about.
  const highlightedPlantId = Number(searchParams.get("highlightPlant")) || null;
  // The filter lives in the address, so a notification can link to the plants it is about.
  const filterInAddress = searchParams.get("filter");
  const activeFilter: PlantsFilter = isPlantStatus(filterInAddress) ? filterInAddress : "all";
  const isAddPlantRequested = searchParams.get("addPlant") === "1";

  const setActiveFilter = useCallback((filter: PlantsFilter) => {
    setSearchParams((params) => {
      if (filter === "all") params.delete("filter");
      else params.set("filter", filter);
      return params;
    }, { replace: true });
  }, [setSearchParams]);

  function toggleFilter(status: PlantStatus) {
    setActiveFilter(activeFilter === status ? "all" : status);
  }

  const openAddPlantForm = useCallback(() => {
    openDialog({ kind: "addPlant" });
  }, [openDialog]);

  const changeSort = useCallback((sort: PlantsSort) => {
    setSortBy(sort);
    writePlantsSort(sort);
  }, []);

  useEffect(() => {
    void recordDashboardVisit()
      .then((newly) => showUnlockToasts(newly))
      .catch((err) => console.error("Dashboard achievement visit failed:", err));
  }, []);

  // The getting started list links here to add the first plant.
  useEffect(() => {
    if (!isAddPlantRequested) return;
    openAddPlantForm();
    setSearchParams((params) => {
      params.delete("addPlant");
      return params;
    }, { replace: true });
  }, [isAddPlantRequested, openAddPlantForm, setSearchParams]);

  const locationSetupPrompt = searchParams.get("setLocation") === "1";

  const clearLocationSetupParam = useCallback(() => {
    if (searchParams.get("setLocation") !== "1") return;
    setSearchParams((params) => {
      params.delete("setLocation");
      return params;
    }, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (!locationSetupPrompt) return;

    const scrollTimer = window.setTimeout(() => {
      document.getElementById("weather-widget")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 100);

    return () => window.clearTimeout(scrollTimer);
  }, [locationSetupPrompt]);

  useEffect(() => {
    if (!highlightedPlantId || loading) return;

    const scrollTimer = window.setTimeout(() => {
      document.getElementById(`plant-row-${highlightedPlantId}`)?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 100);

    // Clearing the address also clears the filter.
    const clearTimer = window.setTimeout(() => {
      setSearch("");
      setSearchParams({}, { replace: true });
    }, 4000);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [highlightedPlantId, loading, plants, setSearchParams]);

  const counts = useMemo(() => ({
    healthy: plants.filter((p) => p.statuses.includes("HEALTHY")).length,
    wateringNeeded: plants.filter((p) => p.statuses.includes("WATERING_NEEDED")).length,
    offline: plants.filter((p) => p.statuses.includes("OFFLINE")).length,
    rechargeNeeded: plants.filter((p) => p.statuses.includes("RECHARGE_NEEDED")).length,
    noSensor: plants.filter((p) => p.statuses.includes("NO_SENSOR")).length,
  }), [plants]);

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
        locationSetupPrompt={locationSetupPrompt}
        onLocationSet={clearLocationSetupParam}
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
        uncalibratedDeviceIds={uncalibratedDeviceIds}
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
        onClose={closeDialog}
        onPlantsChanged={() => void refresh()}
      />
    </Stack>
  );
}
