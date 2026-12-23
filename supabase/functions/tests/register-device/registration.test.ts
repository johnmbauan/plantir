import { describe, it } from "jsr:@std/testing/bdd";
import { assertEquals, assertRejects, assertThrows } from "jsr:@std/assert";
import { checkPairingTokenIsUsable, registerDevice } from "../../register-device/registration.ts";
import { HttpError } from "../../_shared/http.ts";
import { createFakePostgresConnection } from "../utils/fake_postgres.ts";

const NOW_MS = Date.parse("2026-06-01T12:00:00Z");

/** Builds a pairing token that is still usable, with any field overridden. */
function buildPairingToken(overrides: Record<string, unknown> = {}) {
  return {
    id: "pairing-1",
    user_id: "owner-1",
    plant_id: 7,
    expires_at: new Date(Date.now() + 60_000),
    used_at: null,
    ...overrides,
  };
}

/** Lists the queries a connection ran, by their first words, to show what the transaction did. */
function listQueryStarts(connection: ReturnType<typeof createFakePostgresConnection>): string[] {
  return connection.queries.map((query) => query.sql.trim().split(/\s+/).slice(0, 2).join(" "));
}

describe("checkPairingTokenIsUsable", () => {
  it("accepts a token that is unused and not expired", () => {
    checkPairingTokenIsUsable(buildPairingToken({ expires_at: new Date(NOW_MS + 1) }), NOW_MS);
  });

  it("refuses a missing, used or expired token with a 400 that says which", () => {
    const cases: Array<[ReturnType<typeof buildPairingToken> | undefined, string]> = [
      [undefined, "Invalid pairing token"],
      [buildPairingToken({ used_at: new Date(NOW_MS) }), "Pairing token already used"],
      [buildPairingToken({ expires_at: new Date(NOW_MS) }), "Pairing token expired"],
    ];
    for (const [pairing, message] of cases) {
      const error = assertThrows(() => checkPairingTokenIsUsable(pairing, NOW_MS), HttpError, message);
      assertEquals(error.status, 400);
    }
  });
});

describe("registerDevice", () => {
  it("creates the sensor with the default 2400/850 calibration and marks the token used", async () => {
    const connection = createFakePostgresConnection([
      { rows: [buildPairingToken()] },
      { rows: [] },
      { rows: [{ id: 42 }] },
    ]);
    assertEquals(await registerDevice(connection as never, "token-1", "SN-1"), {
      deviceId: 42,
      serialNumber: "SN-1",
    });
    assertEquals(listQueryStarts(connection), [
      "BEGIN",
      "SELECT id,",
      "SELECT id,",
      "INSERT INTO",
      "INSERT INTO",
      "UPDATE public.device_pairing_tokens",
      "COMMIT",
    ]);
    assertEquals(connection.queries[4].args, [42, 15, 2400, 850, 8 * 60 * 60]);
    assertEquals(connection.queries[5].args, ["SN-1", 42, "pairing-1"]);
  });

  it("pairs a sensor the owner already has again without making a new one", async () => {
    const connection = createFakePostgresConnection([
      { rows: [buildPairingToken()] },
      { rows: [{ id: 9, user_id: "owner-1" }] },
    ]);
    assertEquals(await registerDevice(connection as never, "token-1", "SN-1"), {
      deviceId: 9,
      serialNumber: "SN-1",
    });
    assertEquals(listQueryStarts(connection), [
      "BEGIN",
      "SELECT id,",
      "SELECT id,",
      "UPDATE public.device_pairing_tokens",
      "COMMIT",
    ]);
  });

  it("records a serial number owned by another account, commits that, then refuses with a 409", async () => {
    const connection = createFakePostgresConnection([
      { rows: [buildPairingToken()] },
      { rows: [{ id: 9, user_id: "someone-else" }] },
    ]);
    const error = await assertRejects(
      () => registerDevice(connection as never, "token-1", "SN-1"),
      HttpError,
      "Device serial number already registered",
    );
    assertEquals(error.status, 409);
    assertEquals(listQueryStarts(connection), [
      "BEGIN",
      "SELECT id,",
      "SELECT id,",
      "UPDATE public.device_pairing_tokens",
      "COMMIT",
    ]);
    assertEquals(connection.queries[3].sql.includes("device_owned_by_another_user"), true);
  });

  it("rolls back when the token cannot be used", async () => {
    const connection = createFakePostgresConnection([{ rows: [] }]);
    await assertRejects(() => registerDevice(connection as never, "token-1", "SN-1"), HttpError, "Invalid pairing token");
    assertEquals(listQueryStarts(connection), ["BEGIN", "SELECT id,", "ROLLBACK"]);
  });

  it("rolls back when the new sensor row gets no id", async () => {
    const connection = createFakePostgresConnection([{ rows: [buildPairingToken()] }, { rows: [] }, { rows: [] }]);
    await assertRejects(() => registerDevice(connection as never, "token-1", "SN-1"), HttpError, "Failed to create device");
    assertEquals(listQueryStarts(connection).at(-1), "ROLLBACK");
  });
});
