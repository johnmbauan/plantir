import { useCallback, useEffect, useMemo, useState } from "react";
import { Stack } from "@mantine/core";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { PlantStatus } from "@/types";
import PlantFilterBar from "@/components/PlantFilterBar";
import PlantLeaderboard from "@/components/PlantLeaderboard";
import PlantDetailModal from "@/components/PlantDetailModal";
import WeatherWidget from "@/components/WeatherWidget";
import OnboardingChecklist from "@/components/OnboardingChecklist";
import { recordDashboardVisit, showUnlockToasts } from "@/services/achievementService";
import { useDashboardPlants } from "@/pages/dashboard/useDashboardPlants";
import {
  DEFAULT_DASHBOARD_SORT,
  readDashboardSort,
  sortDashboardPlants,
  writeDashboardSort,
  type DashboardSort,
} from "@/utils/dashboardSort";
import { getWateringReportsByPlantId } from "@/utils/wateringReport";
import "@/pages/Dashboard.css";

type DashboardFilter = PlantStatus | "all";

export default function Dashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    plants,
    readingsByPlantId,
    snoozesByPlantId,
    loadState,
    refreshing,
    refresh,
    markAsWatered,
    unsnooze,
  } = useDashboardPlants();
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<DashboardFilter>("all");
  const [sortBy, setSortBy] = useState<DashboardSort>(readDashboardSort);
  const [selectedPlantId, setSelectedPlantId] = useState<number | null>(null);

  const loading = loadState === "loading";
  const selectedPlant = plants.find((plant) => plant.id === selectedPlantId) ?? null;
  // Links in notifications name the plant they are about.
  const highlightedPlantId = Number(searchParams.get("highlightPlant")) || null;

  function toggleFilter(status: PlantStatus) {
    setActiveFilter((prev) => (prev === status ? "all" : status));
  }

  const changeSort = useCallback((sort: DashboardSort) => {
    setSortBy(sort);
    writeDashboardSort(sort);
  }, []);

  useEffect(() => {
    void recordDashboardVisit()
      .then((newly) => showUnlockToasts(newly))
      .catch((err) => console.error("Dashboard achievement visit failed:", err));
  }, []);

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

    const clearTimer = window.setTimeout(() => {
      setSearch("");
      setActiveFilter("all");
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

    return sortDashboardPlants(filtered, sortBy);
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
        onAction: () => navigate("/plants-center?tab=plants"),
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
          changeSort(DEFAULT_DASHBOARD_SORT);
        },
      };
    }

    return undefined;
  }, [loadState, refresh, plants.length, visible.length, navigate, changeSort, t]);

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
      />
      <PlantLeaderboard
        plants={visible}
        loading={loading}
        highlightedPlantId={highlightedPlantId}
        snoozesByPlantId={snoozesByPlantId}
        wateringReportsByPlantId={wateringReportsByPlantId}
        onPlantClick={(plant) => setSelectedPlantId(plant.id)}
        onMarkAsWatered={markAsWatered}
        onUnsnooze={unsnooze}
        emptyState={emptyState}
      />
      <PlantDetailModal
        plant={selectedPlant}
        opened={selectedPlant !== null}
        onClose={() => setSelectedPlantId(null)}
      />
    </Stack>
  );
}
