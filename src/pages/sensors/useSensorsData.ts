import { useCallback } from "react";
import { fetchDevices } from "@/services/deviceService";
import { fetchPlants } from "@/services/plantService";
import type { Device, PlantOverview } from "@/types";
import { useAsyncData } from "@/hooks/useAsyncData";
import { showErrorToast } from "@/utils/toasts";

/** Stay the same between renders while the page loads, so the memos that read them do not run again. */
const NO_DEVICES: Device[] = [];
const NO_PLANTS: PlantOverview[] = [];

/** Reads the person's sensors and plants together, and shows an error toast when that fails. */
async function readSensorsAndPlants(): Promise<{ devices: Device[]; plants: PlantOverview[] }> {
  try {
    const [devices, plants] = await Promise.all([fetchDevices(), fetchPlants()]);
    return { devices, plants };
  } catch (err) {
    console.error(err);
    showErrorToast(err);
    throw err;
  }
}

/** Loads the sensors and plants of the Sensors page, and keeps the last ones on screen while they reload. */
export function useSensorsData() {
  const sensorsAndPlants = useAsyncData(readSensorsAndPlants, { keepsDataWhileLoading: true });
  const { reload } = sensorsAndPlants;

  return {
    devices: sensorsAndPlants.data?.devices ?? NO_DEVICES,
    plants: sensorsAndPlants.data?.plants ?? NO_PLANTS,
    isLoading: sensorsAndPlants.isLoading,
    reload: useCallback(() => void reload(), [reload]),
  };
}
