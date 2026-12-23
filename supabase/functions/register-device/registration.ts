// Registers a sensor against a pairing token, inside one transaction. The firmware sends the
// token (from the bundle that create-device-pairing made) and its serial number.

import type { PoolClient } from "postgres";
import { DEFAULT_HUMIDITY_CONFIG } from "../_shared/domain/deviceDefaults.ts";
import { HttpError } from "../_shared/http.ts";
import { withTransaction } from "../_shared/postgres.ts";

/** Holds a pairing token row, locked for the rest of the transaction. */
export interface PairingToken {
  id: string;
  user_id: string;
  plant_id: number | null;
  expires_at: Date;
  used_at: Date | null;
}

/** Holds what the firmware gets back once its sensor is registered. */
export interface RegisteredDevice {
  deviceId: number;
  serialNumber: string;
}

/**
 * Holds how a registration ended inside the transaction:
 * - `registered`: a new sensor row was made.
 * - `re_registered`: the owner paired a sensor they already have again, for example after a reset.
 * - `owned_by_another_user`: the serial number belongs to someone else, and the token records why.
 */
type RegistrationOutcome =
  | { kind: "registered" | "re_registered"; deviceId: number }
  | { kind: "owned_by_another_user" };

/**
 * Checks that a pairing token exists, has not been used and has not expired, and throws a 400 that
 * says which it is otherwise.
 */
export function checkPairingTokenIsUsable(
  pairing: PairingToken | undefined,
  nowMs: number,
): asserts pairing is PairingToken {
  if (!pairing) throw new HttpError(400, "Invalid pairing token");
  if (pairing.used_at) throw new HttpError(400, "Pairing token already used");
  if (pairing.expires_at.getTime() <= nowMs) throw new HttpError(400, "Pairing token expired");
}

/** Reads a pairing token and locks its row until the transaction ends. */
async function readPairingTokenForUpdate(
  connection: PoolClient,
  token: string,
): Promise<PairingToken | undefined> {
  const { rows } = await connection.queryObject<PairingToken>`
    SELECT id, user_id, plant_id, expires_at, used_at
    FROM public.device_pairing_tokens
    WHERE token = ${token}
    FOR UPDATE
  `;
  return rows[0];
}

/** Finds the sensor that already has this serial number, if any. */
async function findDeviceBySerialNumber(
  connection: PoolClient,
  serialNumber: string,
): Promise<{ id: number; user_id: string } | undefined> {
  const { rows } = await connection.queryObject<{ id: number; user_id: string }>`
    SELECT id, user_id FROM public.devices WHERE "serialNumber" = ${serialNumber}
  `;
  return rows[0];
}

/** Creates the sensor row and its humidity settings with the default calibration. */
async function createDeviceWithDefaultConfig(
  connection: PoolClient,
  pairing: PairingToken,
  serialNumber: string,
): Promise<number> {
  const { rows } = await connection.queryObject<{ id: number }>`
    INSERT INTO public.devices ("serialNumber", "plantId", type, user_id)
    VALUES (${serialNumber}, ${pairing.plant_id}, 'humidity', ${pairing.user_id})
    RETURNING id
  `;
  const deviceId = Number(rows[0]?.id);
  if (!deviceId) throw new HttpError(500, "Failed to create device");

  await connection.queryObject`
    INSERT INTO public.humidity_sensors_config (
      "deviceId",
      "minHumidityThreshold",
      "airValue",
      "waterValue",
      "sleepDurationSeconds"
    )
    VALUES (
      ${deviceId},
      ${DEFAULT_HUMIDITY_CONFIG.minHumidityThreshold},
      ${DEFAULT_HUMIDITY_CONFIG.airValue},
      ${DEFAULT_HUMIDITY_CONFIG.waterValue},
      ${DEFAULT_HUMIDITY_CONFIG.sleepDurationSeconds}
    )
  `;
  return deviceId;
}

/** Marks the pairing token as used by this sensor. */
async function markPairingTokenUsed(
  connection: PoolClient,
  pairingId: string,
  serialNumber: string,
  deviceId: number,
): Promise<void> {
  await connection.queryObject`
    UPDATE public.device_pairing_tokens
    SET
      used_at = now(),
      registered_serial_number = ${serialNumber},
      registered_device_id = ${deviceId}
    WHERE id = ${pairingId}
  `;
}

/** Records on the pairing token that the serial number belongs to another account. */
async function markPairingTokenOwnedByAnotherUser(connection: PoolClient, pairingId: string): Promise<void> {
  await connection.queryObject`
    UPDATE public.device_pairing_tokens
    SET
      failed_at = now(),
      failure_reason = 'device_owned_by_another_user'
    WHERE id = ${pairingId}
  `;
}

/** Claims the pairing token for the serial number and gives how the registration ended. */
async function claimPairingToken(
  connection: PoolClient,
  token: string,
  serialNumber: string,
): Promise<RegistrationOutcome> {
  const pairing = await readPairingTokenForUpdate(connection, token);
  checkPairingTokenIsUsable(pairing, Date.now());

  const existingDevice = await findDeviceBySerialNumber(connection, serialNumber);
  if (existingDevice && existingDevice.user_id !== pairing.user_id) {
    // The web app wizard reads this failure from the token to explain what went wrong.
    await markPairingTokenOwnedByAnotherUser(connection, pairing.id);
    return { kind: "owned_by_another_user" };
  }
  if (existingDevice) {
    const deviceId = Number(existingDevice.id);
    await markPairingTokenUsed(connection, pairing.id, serialNumber, deviceId);
    return { kind: "re_registered", deviceId };
  }

  const deviceId = await createDeviceWithDefaultConfig(connection, pairing, serialNumber);
  await markPairingTokenUsed(connection, pairing.id, serialNumber, deviceId);
  return { kind: "registered", deviceId };
}

/**
 * Registers the sensor in one transaction and gives its id. A serial number that belongs to
 * another account is recorded on the token and committed first, then refused with a 409.
 */
export async function registerDevice(
  connection: PoolClient,
  token: string,
  serialNumber: string,
): Promise<RegisteredDevice> {
  const outcome = await withTransaction(connection, () => claimPairingToken(connection, token, serialNumber));
  if (outcome.kind === "owned_by_another_user") {
    throw new HttpError(409, "Device serial number already registered");
  }
  return { deviceId: outcome.deviceId, serialNumber };
}
