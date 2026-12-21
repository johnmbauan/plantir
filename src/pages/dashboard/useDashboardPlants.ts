import { useCallback, useEffect, useState } from "react";
import { notifications } from "@mantine/notifications";
import i18n from "@/i18n";
import {
  fetchRecentSnoozes,
  reportWatering,
  snoozeNotification,
  unsnoozeNotification,
} from "@/services/notificationService";
import { fetchPlants, fetchRecentHumidityReadings } from "@/services/plantService";
import supabase from "@/supabase";
import type { EnrichedPlant, MeasurementPoint, PlantSnooze } from "@/types";
import { getErrorMessage } from "@/utils/error";
import { getWateringPauseHours } from "@/utils/wateringReport";

/** Holds what the shelves need to know about all plants. */
interface DashboardData {
  plants: EnrichedPlant[];
  readingsByPlantId: Map<number, MeasurementPoint[]>;
  snoozesByPlantId: Map<number, PlantSnooze>;
  loadedAt: number;
}

/** Also holds the moisture of each plant before the last load, so its pot can fill up from there. */
interface ShownData extends DashboardData {
  previousMoistureByPlantId: Map<number, number | null>;
}

const NO_DATA: ShownData = {
  plants: [],
  readingsByPlantId: new Map(),
  snoozesByPlantId: new Map(),
  loadedAt: 0,
  previousMoistureByPlantId: new Map(),
};

/** New readings often arrive together, so the page waits this long and then loads once. */
const REALTIME_DELAY_MS = 800;

function showError(error: unknown) {
  console.error(error);
  notifications.show({ color: "red", title: i18n.t("common.error"), message: getErrorMessage(error) });
}

/** Reads the recent readings. The shelves also work without them, only without days left. */
async function readReadingsIfPossible(): Promise<Map<number, MeasurementPoint[]>> {
  try {
    return await fetchRecentHumidityReadings();
  } catch (error) {
    console.error("Failed to load recent readings:", error);
    return new Map();
  }
}

/** Reads everything the shelves need. Returns null, and tells the person, when that fails. */
async function readDashboardData(): Promise<DashboardData | null> {
  try {
    const [plants, snoozesByPlantId, readingsByPlantId] = await Promise.all([
      fetchPlants(),
      fetchRecentSnoozes(),
      readReadingsIfPossible(),
    ]);
    return { plants, snoozesByPlantId, readingsByPlantId, loadedAt: Date.now() };
  } catch (error) {
    showError(error);
    return null;
  }
}

/** Calls back shortly after a sensor sends a reading, and warns once when live updates do not work. */
function useNewMeasurements(onNewMeasurements: () => void) {
  useEffect(() => {
    let timer: number | undefined;
    let hasWarned = false;
    const scheduleCallback = () => {
      if (timer) return;
      timer = window.setTimeout(() => {
        timer = undefined;
        onNewMeasurements();
      }, REALTIME_DELAY_MS);
    };

    const channel = supabase
      .channel("dashboard-measurements")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "humidity_measurements" }, scheduleCallback)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "battery_measurements" }, scheduleCallback)
      .subscribe((status) => {
        if (status !== "CHANNEL_ERROR" || hasWarned) return;
        hasWarned = true;
        notifications.show({
          color: "gray",
          title: i18n.t("dashboard.realtimeUnavailable.title"),
          message: i18n.t("dashboard.realtimeUnavailable.message"),
        });
      });

    return () => {
      if (timer) window.clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [onNewMeasurements]);
}

/**
 * Loads the plants of the dashboard, keeps them up to date, and saves what the person did about a plant.
 * It uses the shared i18n instance instead of useTranslation, whose functions change with the language.
 * Otherwise a new language would load the plants and subscribe again.
 */
export function useDashboardPlants() {
  const [data, setData] = useState(NO_DATA);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "failed">("loading");
  const [refreshing, setRefreshing] = useState(false);

  const showLoadedData = useCallback((loadedData: DashboardData | null) => {
    if (loadedData) {
      setData((previous) => ({
        ...loadedData,
        previousMoistureByPlantId: new Map(previous.plants.map((plant) => [plant.id, plant.humidityPercent])),
      }));
      setLoadState("ready");
    } else {
      // Plants that are already on screen stay there when a later load fails.
      setLoadState((previous) => (previous === "loading" ? "failed" : previous));
    }
  }, []);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    showLoadedData(await readDashboardData());
    setRefreshing(false);
  }, [showLoadedData]);

  useEffect(() => {
    void readDashboardData().then(showLoadedData);
  }, [showLoadedData]);

  useNewMeasurements(refresh);

  /** Saves a change to a plant's reminder, and shows it once it is saved. */
  const saveSnoozeChange = useCallback(async (plantId: number, save: () => Promise<PlantSnooze | void>) => {
    try {
      const snooze = await save();
      setData((previous) => {
        const snoozesByPlantId = new Map(previous.snoozesByPlantId);
        if (snooze) snoozesByPlantId.set(plantId, snooze);
        else snoozesByPlantId.delete(plantId);
        return { ...previous, snoozesByPlantId };
      });
    } catch (error) {
      showError(error);
    }
  }, []);

  const markAsWatered = useCallback(
    (plant: EnrichedPlant) =>
      saveSnoozeChange(plant.id, () => reportWatering(plant.id, getWateringPauseHours(plant.sleepDurationSeconds))),
    [saveSnoozeChange],
  );

  const remindLater = useCallback(
    (plant: EnrichedPlant, hours: 24 | 48) =>
      saveSnoozeChange(plant.id, () => snoozeNotification(plant.id, hours)),
    [saveSnoozeChange],
  );

  const undoReminderChange = useCallback(
    (plant: EnrichedPlant) => saveSnoozeChange(plant.id, () => unsnoozeNotification(plant.id)),
    [saveSnoozeChange],
  );

  return { ...data, loadState, refreshing, refresh, markAsWatered, remindLater, undoReminderChange };
}
