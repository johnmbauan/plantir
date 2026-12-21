import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Skeleton } from "@mantine/core";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import IconRefresh from "@/components/icons/IconRefresh";
import OnboardingChecklist from "@/components/OnboardingChecklist";
import PlantDetailModal from "@/components/PlantDetailModal";
import PlantFilterSearch from "@/components/PlantFilterSearch";
import PlantShelves from "@/components/PlantShelf/PlantShelves";
import ThirstHeading from "@/components/PlantShelf/ThirstHeading";
import WeatherWidget from "@/components/WeatherWidget";
import { useWeatherCity } from "@/context/WeatherCityContext";
import { useDashboardPlants } from "@/pages/dashboard/useDashboardPlants";
import { recordDashboardVisit, showUnlockToasts } from "@/services/achievementService";
import { buildPlantShelves } from "@/utils/plantShelves";
import { getRainDay } from "@/utils/rainForecast";
import "@/pages/Dashboard.css";

/** With more plants than this, the pots are small and there is a search field. */
const MAX_LARGE_POTS = 12;

function LoadingShelves() {
  return (
    <div data-testid="dashboard-loading">
      <Skeleton height={44} maw={420} radius="md" />
      <div className="dashboard__loading-pots">
        {[0, 1, 2].map((pot) => (
          <Skeleton key={pot} height={190} width={140} radius="md" />
        ))}
      </div>
    </div>
  );
}

/** Says why there are no plants to show, and offers the way out. */
function DashboardMessage({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="dashboard-heading">
      <div>
        <h1 className="dashboard-heading__headline">{title}</h1>
        <p className="dashboard-heading__explanation">{description}</p>
        <Button mt="md" onClick={onAction}>
          {actionLabel}
        </Button>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { forecast, ensureForecast } = useWeatherCity();
  const {
    plants,
    readingsByPlantId,
    snoozesByPlantId,
    loadedAt,
    previousMoistureByPlantId,
    loadState,
    refreshing,
    refresh,
    markAsWatered,
    remindLater,
    undoReminderChange,
  } = useDashboardPlants();
  const [search, setSearch] = useState("");
  const [selectedPlantId, setSelectedPlantId] = useState<number | null>(null);

  const loading = loadState === "loading";
  const hasManyPlants = plants.length > MAX_LARGE_POTS;
  const hasOutdoorPlant = plants.some((plant) => plant.is_outdoor);
  // Links in notifications name the plant they are about.
  const highlightedPlantId = Number(searchParams.get("highlightPlant")) || null;
  const locationSetupPrompt = searchParams.get("setLocation") === "1";
  const rainDay = getRainDay(forecast);
  const selectedPlant = plants.find((plant) => plant.id === selectedPlantId) ?? null;

  const shelves = useMemo(
    () => buildPlantShelves(plants, readingsByPlantId, snoozesByPlantId, loadedAt),
    [plants, readingsByPlantId, snoozesByPlantId, loadedAt],
  );

  const visibleShelves = useMemo(() => {
    const query = search.trim().toLowerCase();
    return shelves
      .map((shelf) => ({
        ...shelf,
        plants: shelf.plants.filter(
          ({ plant }) => plant.id === highlightedPlantId || plant.name.toLowerCase().includes(query),
        ),
      }))
      .filter((shelf) => shelf.plants.length > 0);
  }, [shelves, search, highlightedPlantId]);

  useEffect(() => {
    void recordDashboardVisit()
      .then((newly) => showUnlockToasts(newly))
      .catch((err) => console.error("Dashboard achievement visit failed:", err));
  }, []);

  useEffect(() => {
    // Rain only matters to plants that stand in it.
    if (hasOutdoorPlant) ensureForecast();
  }, [hasOutdoorPlant, ensureForecast]);

  const clearLocationSetupParam = useCallback(() => {
    if (searchParams.get("setLocation") !== "1") return;
    setSearchParams((params) => {
      params.delete("setLocation");
      return params;
    }, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    // The weather comes after the plants, so the page scrolls to it only when they are there.
    if (!locationSetupPrompt || loading) return;

    const scrollTimer = window.setTimeout(() => {
      document.getElementById("weather-widget")?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 100);

    return () => window.clearTimeout(scrollTimer);
  }, [locationSetupPrompt, loading]);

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
      setSearchParams({}, { replace: true });
    }, 4000);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [highlightedPlantId, loading, plants, setSearchParams]);

  return (
    <div className="dashboard">
      {loading && <LoadingShelves />}

      {loadState === "failed" && (
        <DashboardMessage
          title={t("dashboard.loadFailed.title")}
          description={t("dashboard.loadFailed.description")}
          actionLabel={t("dashboard.loadFailed.retry")}
          onAction={() => void refresh()}
        />
      )}

      {loadState === "ready" && plants.length === 0 && (
        <DashboardMessage
          title={t("dashboard.empty.noPlantsTitle")}
          description={t("dashboard.empty.noPlantsDescription")}
          actionLabel={t("dashboard.empty.addFirstPlant")}
          onAction={() => navigate("/plants-center?tab=plants")}
        />
      )}

      {plants.length > 0 && (
        <div className="dashboard-heading">
          <ThirstHeading shelves={shelves} rainDay={rainDay} />
          <div className="dashboard-heading__tools">
            {hasManyPlants && <PlantFilterSearch value={search} onChange={setSearch} />}
            <button
              type="button"
              className={`filter-icon-btn${refreshing ? " filter-icon-btn--spinning" : ""}`}
              onClick={() => void refresh()}
              disabled={refreshing}
              aria-label={t("dashboard.refreshAria")}
            >
              <IconRefresh />
            </button>
          </div>
        </div>
      )}

      <OnboardingChecklist />

      {visibleShelves.length > 0 && (
        <PlantShelves
          shelves={visibleShelves}
          previousMoistureByPlantId={previousMoistureByPlantId}
          rainDay={rainDay}
          compact={hasManyPlants}
          highlightedPlantId={highlightedPlantId}
          onOpenPlant={(plant) => setSelectedPlantId(plant.id)}
          onMarkAsWatered={markAsWatered}
          onRemindLater={remindLater}
          onUndo={undoReminderChange}
        />
      )}

      {plants.length > 0 && visibleShelves.length === 0 && (
        <div className="dashboard__no-match">
          <p>{t("dashboard.empty.noMatch", { query: search.trim() })}</p>
          <Button variant="light" onClick={() => setSearch("")}>
            {t("dashboard.empty.clearSearch")}
          </Button>
        </div>
      )}

      {!loading && (hasOutdoorPlant || locationSetupPrompt) && (
        <WeatherWidget locationSetupPrompt={locationSetupPrompt} onLocationSet={clearLocationSetupParam} />
      )}

      <PlantDetailModal
        plant={selectedPlant}
        opened={selectedPlant !== null}
        onClose={() => setSelectedPlantId(null)}
      />
    </div>
  );
}
