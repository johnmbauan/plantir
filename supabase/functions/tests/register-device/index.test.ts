import { afterAll, beforeAll, describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import { stub } from "jsr:@std/testing/mock";
import { Pool } from "postgres";
import { type EdgeHandler, interceptServe, stubEnv, TEST_ANON_KEY, TEST_ENV } from "../utils/supabase_env.ts";
import { createFakePostgresConnection } from "../utils/fake_postgres.ts";

const REGISTER_ENV = { ...TEST_ENV, SUPABASE_DB_URL: "postgres://test:test@localhost:5432/test" };

let handler: EdgeHandler;
let restoreEnv: () => void;

beforeAll(async () => {
  restoreEnv = stubEnv(REGISTER_ENV);
  const intercept = interceptServe();
  await import("../../register-device/index.ts");
  intercept.restore();
  handler = intercept.getHandler();
});

afterAll(() => restoreEnv());

/** Builds a request from the firmware with the given body and anon key. */
function buildFirmwareRequest(body: string, apikey = TEST_ANON_KEY): Request {
  return new Request("https://edge.fn/register-device", { method: "POST", headers: { apikey }, body });
}

describe("register-device", () => {
  it("returns 405 for anything but POST", async () => {
    const res = await handler(new Request("https://edge.fn/register-device"));
    assertEquals(res.status, 405);
  });

  it("returns 401 without the anon key", async () => {
    const res = await handler(buildFirmwareRequest("{}", "wrong-key"));
    assertEquals(res.status, 401);
  });

  it("returns 400 for a body that is not JSON", async () => {
    const res = await handler(buildFirmwareRequest("not json"));
    assertEquals(res.status, 400);
    assertEquals((await res.json()).error, "Invalid JSON body");
  });

  it("returns 400 without a token or serial number", async () => {
    const res = await handler(buildFirmwareRequest(JSON.stringify({ token: " ", serialNumber: "SN-1" })));
    assertEquals(res.status, 400);
  });

  it("registers the sensor and returns its id", async () => {
    const connection = createFakePostgresConnection([
      { rows: [{ id: "p-1", user_id: "owner-1", plant_id: null, expires_at: new Date(Date.now() + 60_000), used_at: null }] },
      { rows: [] },
      { rows: [{ id: 42 }] },
    ]);
    using _connect = stub(Pool.prototype, "connect", async () => connection as never);
    using _end = stub(Pool.prototype, "end", async () => {});
    const res = await handler(buildFirmwareRequest(JSON.stringify({ token: " token-1 ", serialNumber: "SN-1" })));
    assertEquals(res.status, 200);
    assertEquals(await res.json(), { deviceId: 42, serialNumber: "SN-1" });
    assertEquals(connection.queries[1].args, ["token-1"]);
  });
});
