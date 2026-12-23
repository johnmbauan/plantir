import { DEFAULT_HUMIDITY_CONFIG } from "@domain/deviceDefaults";
import type { DeviceInput } from "@/services/deviceService";
import type { Device } from "@/types";

export function defaultFormValues(): DeviceInput {
  return {
    serialNumber: "",
    plantId: null,
    type: "humidity",
    humidityConfig: { ...DEFAULT_HUMIDITY_CONFIG },
  };
}

export function formValuesFromDevice(device: Device): DeviceInput {
  const sleepDurationSeconds =
    device.humidityConfig?.sleepDurationSeconds ?? DEFAULT_HUMIDITY_CONFIG.sleepDurationSeconds;

  return {
    serialNumber: device.serialNumber,
    plantId: device.plantId,
    type: device.type,
    humidityConfig: device.humidityConfig
      ? {
          minHumidityThreshold: device.humidityConfig.minHumidityThreshold,
          airValue: device.humidityConfig.airValue,
          waterValue: device.humidityConfig.waterValue,
          sleepDurationSeconds,
        }
      : { ...DEFAULT_HUMIDITY_CONFIG },
  };
}
