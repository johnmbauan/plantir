import supabase from "@/supabase";
import type { CalibrationReading, Device, DeviceType, HumidityConfig, PairingBundle, PairingPollResult } from "@/types";
import { evaluateAndToastUnlocks } from "@/services/achievementService";
import { invokeEdgeFunction } from "@/services/edgeFunctionClient";
import { readSignedInUser } from "@/utils/readSignedInUser";

/** Holds a device row as the devices query returns it, with its plant name and sensor settings. */
interface RawDeviceWithConfig {
  id: number;
  serialNumber: string;
  plantId: number | null;
  type: DeviceType;
  plants: { name: string } | null;
  humidity_sensors_config: RawHumidityConfig[];
}

/** Holds a sensor settings row as the database stores it. */
interface RawHumidityConfig extends Omit<HumidityConfig, "deviceId" | "calibratedAt"> {
  calibrated_at?: string | null;
}

/** Builds the app's device from its database row. */
function buildDevice(raw: RawDeviceWithConfig): Device {
  const config = raw.humidity_sensors_config?.[0] ?? null;
  return {
    id: raw.id,
    serialNumber: raw.serialNumber,
    plantId: raw.plantId,
    plantName: raw.plants?.name ?? null,
    type: raw.type,
    humidityConfig: config
      ? {
          id: config.id,
          deviceId: raw.id,
          minHumidityThreshold: config.minHumidityThreshold,
          airValue: config.airValue,
          waterValue: config.waterValue,
          sleepDurationSeconds: config.sleepDurationSeconds,
          calibrationModeStartedAt: config.calibrationModeStartedAt ?? null,
          calibratedAt: config.calibrated_at ?? null,
        }
      : null,
  };
}

/** Reads the signed-in account's devices with their plants and sensor settings. */
export async function fetchDevices(): Promise<Device[]> {
  const user = await readSignedInUser();

  const { data, error } = await supabase
    .from("devices")
    .select(
      `id, serialNumber, plantId, type,
       plants(name),
       humidity_sensors_config(id, minHumidityThreshold, airValue, waterValue, sleepDurationSeconds, calibrationModeStartedAt, calibrated_at)`,
    )
    .eq("user_id", user.id);

  if (error) throw error;

  return (data as unknown as RawDeviceWithConfig[]).map(buildDevice);
}

/** Holds what a person enters to add or change a device. */
export interface DeviceInput {
  serialNumber: string;
  plantId: number | null;
  type: DeviceType;
  humidityConfig: Omit<HumidityConfig, "id" | "deviceId" | "calibrationModeStartedAt" | "calibratedAt">;
}

/**
 * Creates a device for the signed-in account, with its sensor settings when it is a humidity
 * sensor. When the settings cannot be saved, the device is removed again.
 */
export async function createDevice(values: DeviceInput): Promise<{ id: number }> {
  const user = await readSignedInUser();

  const { data: device, error: deviceError } = await supabase
    .from("devices")
    .insert([{ serialNumber: values.serialNumber, plantId: values.plantId ?? null, type: values.type, user_id: user.id }])
    .select("id")
    .single();

  if (deviceError) throw deviceError;

  if (values.type === "humidity") {
    const { error: configError } = await supabase
      .from("humidity_sensors_config")
      .insert([{ ...values.humidityConfig, deviceId: device.id }]);

    if (configError) {
      // Removes the device again, so no device is left without its settings.
      await supabase.from("devices").delete().eq("id", device.id);
      throw configError;
    }
  }

  void evaluateAndToastUnlocks();
  return { id: device.id };
}

/** Updates a device of the signed-in account, creating its sensor settings when it has none yet. */
export async function updateDevice(id: number, values: DeviceInput): Promise<void> {
  const user = await readSignedInUser();

  const { error: deviceError } = await supabase
    .from("devices")
    .update({ serialNumber: values.serialNumber, plantId: values.plantId ?? null, type: values.type })
    .eq("id", id)
    .eq("user_id", user.id);

  if (deviceError) throw deviceError;

  if (values.type === "humidity") {
    const { data: existing, error: existingError } = await supabase
      .from("humidity_sensors_config")
      .select("id")
      .eq("deviceId", id)
      .maybeSingle();

    if (existingError) throw existingError;

    if (existing) {
      const { error: configError } = await supabase
        .from("humidity_sensors_config")
        .update(values.humidityConfig)
        .eq("deviceId", id);

      if (configError) throw configError;
    } else {
      const { error: configError } = await supabase
        .from("humidity_sensors_config")
        .insert([{ ...values.humidityConfig, deviceId: id }]);

      if (configError) throw configError;
    }
  }
  void evaluateAndToastUnlocks();
}

/** Deletes a device of the signed-in account. */
export async function deleteDevice(id: number): Promise<void> {
  const user = await readSignedInUser();

  const { error } = await supabase.from("devices").delete().eq("id", id).eq("user_id", user.id);
  if (error) throw error;
}

/** Creates the setup code a new sensor reads to join the account, optionally for a given plant. */
export async function createPairingBundle(plantId?: number | null): Promise<PairingBundle> {
  const result = await invokeEdgeFunction<Partial<PairingBundle> | null>("create-device-pairing", {
    plantId: plantId ?? null,
  });
  if (!result?.tokenId || !result.bundle || !result.expiresAt) {
    throw new Error("Invalid pairing bundle response");
  }
  return result as PairingBundle;
}

/** Tells the sensor to send raw readings for calibration, from now on. */
export async function startCalibrationMode(deviceId: number): Promise<void> {
  const { error } = await supabase
    .from("humidity_sensors_config")
    .update({ calibrationModeStartedAt: new Date().toISOString() })
    .eq("deviceId", deviceId);

  if (error) throw error;
}

/** Tells the sensor to stop sending raw readings for calibration. */
export async function clearCalibrationMode(deviceId: number): Promise<void> {
  const { error } = await supabase
    .from("humidity_sensors_config")
    .update({ calibrationModeStartedAt: null })
    .eq("deviceId", deviceId);

  if (error) throw error;
}

/** Reads whether the sensor is currently asked to send raw readings for calibration. */
export async function fetchIsCalibrationModeActive(deviceId: number): Promise<boolean> {
  const { data, error } = await supabase
    .from("humidity_sensors_config")
    .select("calibrationModeStartedAt")
    .eq("deviceId", deviceId)
    .maybeSingle();

  if (error) throw error;
  return data?.calibrationModeStartedAt != null;
}

/** Reads the sensor's latest raw calibration reading after the given time, or null when there is none. */
export async function fetchLatestCalibrationReading(
  deviceId: number,
  since: string,
): Promise<CalibrationReading | null> {
  const { data, error } = await supabase
    .from("calibration_readings")
    .select("id, deviceId, rawValue, createdAt")
    .eq("deviceId", deviceId)
    .gt("createdAt", since)
    .order("createdAt", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data as CalibrationReading | null;
}

/**
 * Saves the sensor's dry and wet readings, ends calibration mode and removes the raw readings it
 * sent meanwhile.
 */
export async function saveCalibrationValues(
  deviceId: number,
  airValue: number,
  waterValue: number,
): Promise<void> {
  const { error: configError } = await supabase
    .from("humidity_sensors_config")
    .update({
      airValue,
      waterValue,
      calibrationModeStartedAt: null,
      calibrated_at: new Date().toISOString(),
    })
    .eq("deviceId", deviceId);

  if (configError) throw configError;

  const { error: deleteError } = await supabase
    .from("calibration_readings")
    .delete()
    .eq("deviceId", deviceId);

  if (deleteError) throw deleteError;
  void evaluateAndToastUnlocks();
}

/** Reads whether a sensor has used the setup code yet, and how that went. */
export async function fetchPairingTokenStatus(tokenId: string): Promise<PairingPollResult> {
  const { data, error } = await supabase
    .from("device_pairing_tokens")
    .select("used_at, registered_device_id, registered_serial_number, failed_at, failure_reason")
    .eq("id", tokenId)
    .single();

  if (error) throw error;

  if (data.used_at) {
    return {
      used: true,
      failed: false,
      deviceId: data.registered_device_id ?? undefined,
      serialNumber: data.registered_serial_number ?? undefined,
    };
  }

  if (data.failed_at) {
    return {
      used: false,
      failed: true,
      failureReason: data.failure_reason ?? undefined,
    };
  }

  return { used: false, failed: false };
}
