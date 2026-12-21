import { useCallback, useEffect, useState } from "react";
import { notifications } from "@mantine/notifications";
import i18n from "@/i18n";
import {
  fetchRecentSnoozes,
  reportWatering,
  unsnoozeNotification,
} from "@/services/notificationService";
import { fetchDevices } from "@/services/deviceService";
import { fetchPlants, fetchRecentHumidityReadings } from "@/services/plantService";
import { isDeviceCalibrated } from "@/pages/sensors/utils";
import supabase from "@/supabase";
import type { EnrichedPlant, MeasurementPoint, PlantSnooze } from "@/types";
import { getErrorMessage } from "@/utils/error";
import { getWateringPauseHours } from "@/utils/wateringReport";

/** Holds what the dashboard needs to know about all plants. */
interface DashboardData {
  plants: EnrichedPlant[];
  snoozesByPlantId: Map<number, PlantSnooze>;
  /** Recent readings, to check reported waterings against. Empty when no watering was reported. */
  readingsByPlantId: Map<number, MeasurementPoint[]>;
  /** Sensors that were never calibrated, so their plants can say so. Empty when the sensors could not be read. */
  uncalibratedDeviceIds: Set<number>;
}

const NO_DATA: DashboardData = {
  plants: [],
  snoozesByPlantId: new Map(),
  readingsByPlantId: new Map(),
  uncalibratedDeviceIds: new Set(),
};

/** New readings often arrive together, so the page waits this long and then loads once. */
const REALTIME_DELAY_MS = 800;

function showError(error: unknown) {
  console.error(error);
  notifications.show({ color: "red", title: i18n.t("common.error"), message: getErrorMessage(error) });
}

/** Reads the recent readings. The dashboard also works without them. */
async function readReadingsIfPossible(): Promise<Map<number, MeasurementPoint[]>> {
  try {
    return await fetchRecentHumidityReadings();
  } catch (error) {
    console.error("Failed to load recent readings:", error);
    return new Map();
  }
}

/** Reads which sensors were never calibrated. The dashboard also works without knowing. */
async function readUncalibratedDeviceIdsIfPossible(): Promise<Set<number>> {
  try {
    const devices = await fetchDevices();
    return new Set(devices.filter((device) => !isDeviceCalibrated(device)).map((device) => device.id));
  } catch (error) {
    console.error("Failed to load sensors:", error);
    return new Set();
  }
}

/** Reads everything the dashboard needs. Returns null, and tells the person, when that fails. */
async function readDashboardData(): Promise<DashboardData | null> {
  try {
    const [plants, snoozesByPlantId, uncalibratedDeviceIds] = await Promise.all([
      fetchPlants(),
      fetchRecentSnoozes(),
      readUncalibratedDeviceIdsIfPossible(),
    ]);
    const hasReportedWatering = [...snoozesByPlantId.values()].some((snooze) => snooze.reason === "watered");
    const readingsByPlantId = hasReportedWatering ? await readReadingsIfPossible() : NO_DATA.readingsByPlantId;
    return { plants, snoozesByPlantId, readingsByPlantId, uncalibratedDeviceIds };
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
      setData(loadedData);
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

  /** Resumes the reminder of a plant. This also takes back a reported watering. */
  const unsnooze = useCallback(
    (plantId: number) => saveSnoozeChange(plantId, () => unsnoozeNotification(plantId)),
    [saveSnoozeChange],
  );

  return { ...data, loadState, refreshing, refresh, markAsWatered, unsnooze };
}
