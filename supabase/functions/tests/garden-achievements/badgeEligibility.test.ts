import { beforeEach, describe, it } from "jsr:@std/testing/bdd";
import { assert, assertEquals, assertRejects } from "jsr:@std/assert";
import {
  type BadgeFacts,
  findMonitoredPlantHealth,
  getEligibleBadgeKeys,
  readBadgeFacts,
} from "../../garden-achievements/badgeEligibility.ts";
import type { GardenProgress } from "../../garden-achievements/achievementTypes.ts";
import {
  createFakeSupabaseClient,
  type FakeTableAnswer,
  type RecordedQueryCalls,
} from "../utils/fake_supabase.ts";

// ---------------------------------------------------------------------------
// Shared fixtures
// ---------------------------------------------------------------------------

const BASE_PROGRESS: GardenProgress = {
  user_id: "user-1",
  last_dashboard_visit: null,
  last_all_healthy_date: null,
  healthy_streak_days: 0,
  client_events: {},
};

/** Finds the badge keys an account earns, by reading its facts and applying the rules. */
async function findEligibleBadgeKeys(
  client: ReturnType<typeof createFakeSupabaseClient>,
  userId: string,
  progress: GardenProgress,
): Promise<string[]> {
  return getEligibleBadgeKeys(await readBadgeFacts(client as any, userId, progress));
}

/**
 * Default empty state satisfying all parallel queries in
 * readBadgeFacts. Override individual keys per test.
 *
 * notifications:1 → watering query (first call)
 * notifications:2 → offline query  (second call, same Promise.all)
 */
const EMPTY_TABLES: Record<string, FakeTableAnswer> = {
  plants: { data: [] },
  devices: { data: [] },
  profiles: { data: null },
  "notifications:1": { data: [] },
  "notifications:2": { data: [] },
  battery_measurements: { data: [] },
};

// ---------------------------------------------------------------------------
// findMonitoredPlantHealth
// ---------------------------------------------------------------------------

describe("findMonitoredPlantHealth", () => {
  describe("when there are no monitored devices", () => {
    it("reports no monitored plants and not all healthy", async () => {
      const client = createFakeSupabaseClient({ devices: { data: [] } });
      assertEquals(
        await findMonitoredPlantHealth(client as any, "user-1"),
        { monitoredPlantCount: 0, areAllHealthy: false },
      );
    });
  });

  describe("device configuration", () => {
    it("reports not all healthy when a device has no humidity config", async () => {
      const client = createFakeSupabaseClient({
        devices: { data: [{ id: 1, plantId: 10, humidity_sensors_config: null }] },
        humidity_measurements: { data: null },
      });
      assertEquals(
        await findMonitoredPlantHealth(client as any, "user-1"),
        { monitoredPlantCount: 1, areAllHealthy: false },
      );
    });

    it("normalises config returned as a single-element array", async () => {
      const recent = new Date(Date.now() - 60_000).toISOString();
      const client = createFakeSupabaseClient({
        devices: {
          data: [{
            id: 1,
            plantId: 10,
            humidity_sensors_config: [{ minHumidityThreshold: 40, sleepDurationSeconds: 3600 }],
          }],
        },
        humidity_measurements: { data: { humidityPercentage: 75, createdAt: recent } },
      });
      assertEquals(
        await findMonitoredPlantHealth(client as any, "user-1"),
        { monitoredPlantCount: 1, areAllHealthy: true },
      );
    });
  });

  describe("plant health evaluation", () => {
    let recent: string;

    beforeEach(() => {
      recent = new Date(Date.now() - 60_000).toISOString(); // 1 minute ago
    });

    it("reports all healthy for a fresh measurement above the threshold", async () => {
      const client = createFakeSupabaseClient({
        devices: {
          data: [{
            id: 1,
            plantId: 10,
            humidity_sensors_config: { minHumidityThreshold: 40, sleepDurationSeconds: 3600 },
          }],
        },
        humidity_measurements: { data: { humidityPercentage: 75, createdAt: recent } },
      });
      assertEquals(
        await findMonitoredPlantHealth(client as any, "user-1"),
        { monitoredPlantCount: 1, areAllHealthy: true },
      );
    });

    it("reports not all healthy when humidity is below the threshold", async () => {
      const client = createFakeSupabaseClient({
        devices: {
          data: [{
            id: 1,
            plantId: 10,
            humidity_sensors_config: { minHumidityThreshold: 80, sleepDurationSeconds: 3600 },
          }],
        },
        humidity_measurements: { data: { humidityPercentage: 50, createdAt: recent } },
      });
      assertEquals(
        await findMonitoredPlantHealth(client as any, "user-1"),
        { monitoredPlantCount: 1, areAllHealthy: false },
      );
    });

    it("reports not all healthy when the measurement is stale (> 2× sleep cycle)", async () => {
      // Two sleep cycles of 3600 s allow a reading to be 7200 s old.
      const stale = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(); // 3 h ago
      const client = createFakeSupabaseClient({
        devices: {
          data: [{
            id: 1,
            plantId: 10,
            humidity_sensors_config: { minHumidityThreshold: 40, sleepDurationSeconds: 3600 },
          }],
        },
        humidity_measurements: { data: { humidityPercentage: 75, createdAt: stale } },
      });
      assertEquals(
        await findMonitoredPlantHealth(client as any, "user-1"),
        { monitoredPlantCount: 1, areAllHealthy: false },
      );
    });

    it("counts a plant exactly at the threshold as healthy, as the dashboard does", async () => {
      const client = createFakeSupabaseClient({
        devices: {
          data: [{
            id: 1,
            plantId: 10,
            humidity_sensors_config: { minHumidityThreshold: 40, sleepDurationSeconds: 3600 },
          }],
        },
        humidity_measurements: { data: { humidityPercentage: 40, createdAt: recent } },
      });
      assertEquals(
        await findMonitoredPlantHealth(client as any, "user-1"),
        { monitoredPlantCount: 1, areAllHealthy: true },
      );
    });

    it("judges a deep-pot plant on its humidity boosted for the pot depth", async () => {
      // A raw 15 % in a deep pot is an effective 28 %, which is above the threshold of 25.
      const client = createFakeSupabaseClient({
        devices: {
          data: [{
            id: 1,
            plantId: 10,
            humidity_sensors_config: { minHumidityThreshold: 25, sleepDurationSeconds: 3600 },
          }],
        },
        plants: { data: [{ id: 10, pot_depth_class: "deep" }] },
        humidity_measurements: { data: { humidityPercentage: 15, createdAt: recent } },
      });
      assertEquals(
        await findMonitoredPlantHealth(client as any, "user-1"),
        { monitoredPlantCount: 1, areAllHealthy: true },
      );
    });

    it("reports not all healthy when no measurement row exists", async () => {
      const client = createFakeSupabaseClient({
        devices: {
          data: [{
            id: 1,
            plantId: 10,
            humidity_sensors_config: { minHumidityThreshold: 40, sleepDurationSeconds: 3600 },
          }],
        },
        humidity_measurements: { data: null },
      });
      assertEquals(
        await findMonitoredPlantHealth(client as any, "user-1"),
        { monitoredPlantCount: 1, areAllHealthy: false },
      );
    });
  });

  describe("multiple monitored plants", () => {
    it("reports all healthy when every plant is healthy", async () => {
      const recent = new Date(Date.now() - 60_000).toISOString();
      const recordedCalls: Record<string, RecordedQueryCalls> = {};
      const client = createFakeSupabaseClient(
        {
          devices: {
            data: [
              { id: 1, plantId: 10, humidity_sensors_config: { minHumidityThreshold: 40, sleepDurationSeconds: 3600 } },
              { id: 2, plantId: 20, humidity_sensors_config: { minHumidityThreshold: 40, sleepDurationSeconds: 3600 } },
            ],
          },
          humidity_measurements: { data: { humidityPercentage: 75, createdAt: recent } },
        },
        { recordedCalls },
      );
      assertEquals(
        await findMonitoredPlantHealth(client as any, "user-1"),
        { monitoredPlantCount: 2, areAllHealthy: true },
      );
      assertEquals(recordedCalls.humidity_measurements.limitArgs.length, 2);
    });

    it("short-circuits after the first unhealthy plant", async () => {
      const recent = new Date(Date.now() - 60_000).toISOString();
      const recordedCalls: Record<string, RecordedQueryCalls> = {};
      const client = createFakeSupabaseClient(
        {
          devices: {
            data: [
              { id: 1, plantId: 10, humidity_sensors_config: { minHumidityThreshold: 90, sleepDurationSeconds: 3600 } },
              { id: 2, plantId: 20, humidity_sensors_config: { minHumidityThreshold: 40, sleepDurationSeconds: 3600 } },
            ],
          },
          humidity_measurements: { data: { humidityPercentage: 50, createdAt: recent } },
        },
        { recordedCalls },
      );
      assertEquals(
        await findMonitoredPlantHealth(client as any, "user-1"),
        { monitoredPlantCount: 2, areAllHealthy: false },
      );
      assertEquals(
        recordedCalls.humidity_measurements.limitArgs.length,
        1,
        "should stop querying after the first unhealthy plant",
      );
    });

    it("counts two sensors on the same plant as one monitored plant", async () => {
      const recent = new Date(Date.now() - 60_000).toISOString();
      const config = { minHumidityThreshold: 40, sleepDurationSeconds: 3600 };
      const client = createFakeSupabaseClient({
        devices: {
          data: [
            { id: 1, plantId: 10, humidity_sensors_config: config },
            { id: 2, plantId: 10, humidity_sensors_config: config },
          ],
        },
        humidity_measurements: { data: { humidityPercentage: 75, createdAt: recent } },
      });
      assertEquals(
        await findMonitoredPlantHealth(client as any, "user-1"),
        { monitoredPlantCount: 1, areAllHealthy: true },
      );
    });
  });

  describe("error handling", () => {
    it("rethrows a DB error from the devices query", async () => {
      const client = createFakeSupabaseClient({
        devices: { data: null, error: new Error("connection refused") },
      });
      await assertRejects(
        () => findMonitoredPlantHealth(client as any, "user-1"),
        Error,
        "connection refused",
      );
    });

    it("rethrows a DB error from the plants query", async () => {
      const client = createFakeSupabaseClient({
        devices: { data: [] },
        plants: { data: null, error: new Error("plants unavailable") },
      });
      await assertRejects(
        () => findMonitoredPlantHealth(client as any, "user-1"),
        Error,
        "plants unavailable",
      );
    });
  });
});

// ---------------------------------------------------------------------------
// readBadgeFacts with getEligibleBadgeKeys
// ---------------------------------------------------------------------------

describe("readBadgeFacts with getEligibleBadgeKeys", () => {
  describe("baseline", () => {
    it("returns no badges when all data is empty", async () => {
      const client = createFakeSupabaseClient(EMPTY_TABLES);
      assertEquals(
        await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS),
        [],
      );
    });

    it("returns a deduplicated list of badge keys", async () => {
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        plants: { data: [{ id: 1, imageUrl: null, species_id: null }] },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assertEquals(keys, [...new Set(keys)]);
    });
  });

  describe("setup badges", () => {
    it("earns hello_my_name_is when the user has at least one plant", async () => {
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        plants: { data: [{ id: 1, imageUrl: null, species_id: null }] },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(keys.includes("hello_my_name_is"));
    });

    it("earns stalking_fern_legally when the user has at least one device", async () => {
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        devices: { data: [{ id: 1, plantId: null, humidity_sensors_config: null }] },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(keys.includes("stalking_fern_legally"));
    });

    it("earns matchmaker_of_moisture when a device is linked to a plant", async () => {
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        devices: { data: [{ id: 1, plantId: 10, humidity_sensors_config: null }] },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(keys.includes("matchmaker_of_moisture"));
    });

    it("earns dirt_whisperer_initiate when a device has been calibrated", async () => {
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        devices: {
          data: [{
            id: 1,
            plantId: null,
            humidity_sensors_config: {
              calibrated_at: "2024-01-01T00:00:00Z",
              minHumidityThreshold: 40,
              sleepDurationSeconds: 3600,
            },
          }],
        },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(keys.includes("dirt_whisperer_initiate"));
    });

    it("earns fully_rooted_not_emotionally with a plant, a linked & calibrated device", async () => {
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        plants: { data: [{ id: 1, imageUrl: null, species_id: null }] },
        devices: {
          data: [{
            id: 1,
            plantId: 1,
            humidity_sensors_config: {
              calibrated_at: "2024-01-01T00:00:00Z",
              minHumidityThreshold: 40,
              sleepDurationSeconds: 3600,
            },
          }],
        },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(keys.includes("fully_rooted_not_emotionally"));
    });
  });

  describe("notification badges", () => {
    it("earns hydration_hero when a watering alert is resolved within 48 h", async () => {
      const now = Date.now();
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        "notifications:1": {
          data: [{
            created_at: new Date(now - 2 * 60 * 60 * 1000).toISOString(), // 2 h ago
            resolved_at: new Date(now - 1 * 60 * 60 * 1000).toISOString(), // resolved 1 h ago → diff 1 h
          }],
        },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(keys.includes("hydration_hero"));
    });

    it("earns the_comeback_kid when a watering alert is resolved after 3+ days", async () => {
      const now = Date.now();
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        "notifications:1": {
          data: [{
            created_at: new Date(now - 5 * 24 * 60 * 60 * 1000).toISOString(), // 5 days ago
            resolved_at: new Date(now - 1 * 24 * 60 * 60 * 1000).toISOString(), // resolved 1 day ago → diff 4 days
          }],
        },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(keys.includes("the_comeback_kid"));
    });

    it("earns back_from_the_mulch when an offline alert has been resolved", async () => {
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        "notifications:2": { data: [{ id: 99 }] },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(keys.includes("back_from_the_mulch"));
    });
  });

  describe("battery badge", () => {
    it("earns juice_box_refiller when a device battery recovers past 20% after dropping below 10%", async () => {
      const tableCalls: Record<string, RecordedQueryCalls> = {};
      // Query returns newest-first (ORDER BY createdAt DESC LIMIT 500).
      const client = createFakeSupabaseClient(
        {
          ...EMPTY_TABLES,
          devices: { data: [{ id: 1, plantId: null, humidity_sensors_config: null }] },
          battery_measurements: {
            data: [
              { deviceId: 1, batteryPercent: 25, createdAt: "2024-01-02T00:00:00Z" }, // >20 → recharged
              { deviceId: 1, batteryPercent: 8, createdAt: "2024-01-01T00:00:00Z" }, // below 10 → needs a recharge
            ],
          },
        },
        { recordedCalls: tableCalls },
      );
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(keys.includes("juice_box_refiller"));
      assertEquals(tableCalls.battery_measurements.orderArgs, [
        ["createdAt", { ascending: false }],
      ]);
      assertEquals(tableCalls.battery_measurements.limitArgs, [500]);
    });

    it("does not earn juice_box_refiller when battery never recovers", async () => {
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        devices: { data: [{ id: 1, plantId: null, humidity_sensors_config: null }] },
        battery_measurements: {
          data: [
            { deviceId: 1, batteryPercent: 9, createdAt: "2024-01-02T00:00:00Z" },
            { deviceId: 1, batteryPercent: 8, createdAt: "2024-01-01T00:00:00Z" },
          ],
        },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(!keys.includes("juice_box_refiller"));
    });

    it("does not count a battery at exactly 10% as needing a recharge", async () => {
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        devices: { data: [{ id: 1, plantId: null, humidity_sensors_config: null }] },
        battery_measurements: {
          data: [
            { deviceId: 1, batteryPercent: 25, createdAt: "2024-01-02T00:00:00Z" },
            { deviceId: 1, batteryPercent: 10, createdAt: "2024-01-01T00:00:00Z" },
          ],
        },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(!keys.includes("juice_box_refiller"));
    });

    it("still detects recharge after reversing newest-first rows into chronological order", async () => {
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        devices: { data: [{ id: 1, plantId: null, humidity_sensors_config: null }] },
        battery_measurements: {
          data: [
            { deviceId: 1, batteryPercent: 50, createdAt: "2024-01-03T00:00:00Z" },
            { deviceId: 1, batteryPercent: 5, createdAt: "2024-01-02T00:00:00Z" },
            { deviceId: 1, batteryPercent: 80, createdAt: "2024-01-01T00:00:00Z" },
          ],
        },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(keys.includes("juice_box_refiller"));
    });
  });

  describe("healthy garden badge", () => {
    function buildTwoPlantGarden(rawHumidityPercent: number, potDepthClass: string | null) {
      const recent = new Date(Date.now() - 60_000).toISOString();
      const config = { minHumidityThreshold: 25, sleepDurationSeconds: 3600 };
      return createFakeSupabaseClient({
        ...EMPTY_TABLES,
        plants: {
          data: [
            { id: 10, imageUrl: null, species_id: null, pot_depth_class: potDepthClass },
            { id: 20, imageUrl: null, species_id: null, pot_depth_class: potDepthClass },
          ],
        },
        devices: {
          data: [
            { id: 1, plantId: 10, humidity_sensors_config: config },
            { id: 2, plantId: 20, humidity_sensors_config: config },
          ],
        },
        humidity_measurements: { data: { humidityPercentage: rawHumidityPercent, createdAt: recent } },
      });
    }

    it("earns all_green_no_envy when a deep-pot garden is healthy by its boosted humidity", async () => {
      // A raw 15 % in a deep pot is an effective 28 %, above the threshold of 25.
      const keys = await findEligibleBadgeKeys(buildTwoPlantGarden(15, "deep"), "user-1", BASE_PROGRESS);
      assert(keys.includes("all_green_no_envy"));
    });

    it("does not earn all_green_no_envy when the same reading comes from shallow pots", async () => {
      const keys = await findEligibleBadgeKeys(buildTwoPlantGarden(15, null), "user-1", BASE_PROGRESS);
      assert(!keys.includes("all_green_no_envy"));
    });
  });

  describe("streak badges", () => {
    it("earns seven_days_without_drama after a 7-day healthy streak", async () => {
      const client = createFakeSupabaseClient(EMPTY_TABLES);
      const keys = await findEligibleBadgeKeys(client, "user-1", {
        ...BASE_PROGRESS,
        healthy_streak_days: 7,
      });
      assert(keys.includes("seven_days_without_drama"));
    });

    it("earns both streak badges after a 30-day streak", async () => {
      const client = createFakeSupabaseClient(EMPTY_TABLES);
      const keys = await findEligibleBadgeKeys(client, "user-1", {
        ...BASE_PROGRESS,
        healthy_streak_days: 30,
      });
      assert(keys.includes("seven_days_without_drama"));
      assert(keys.includes("photosynthesis_stan"));
    });

    it("does not earn any streak badge with a 6-day streak", async () => {
      const client = createFakeSupabaseClient(EMPTY_TABLES);
      const keys = await findEligibleBadgeKeys(client, "user-1", {
        ...BASE_PROGRESS,
        healthy_streak_days: 6,
      });
      assert(!keys.includes("seven_days_without_drama"));
      assert(!keys.includes("photosynthesis_stan"));
    });
  });

  describe("client event badges", () => {
    it("earns cloud_oracle when weather_city_set is true", async () => {
      const client = createFakeSupabaseClient(EMPTY_TABLES);
      const keys = await findEligibleBadgeKeys(client, "user-1", {
        ...BASE_PROGRESS,
        client_events: { weather_city_set: true },
      });
      assert(keys.includes("cloud_oracle"));
    });

    it("earns time_traveler when viewed_30d_history is true", async () => {
      const client = createFakeSupabaseClient(EMPTY_TABLES);
      const keys = await findEligibleBadgeKeys(client, "user-1", {
        ...BASE_PROGRESS,
        client_events: { viewed_30d_history: true },
      });
      assert(keys.includes("time_traveler"));
    });

    it("earns midnight_mulcher when alert_hour_visit is true", async () => {
      const client = createFakeSupabaseClient(EMPTY_TABLES);
      const keys = await findEligibleBadgeKeys(client, "user-1", {
        ...BASE_PROGRESS,
        client_events: { alert_hour_visit: true },
      });
      assert(keys.includes("midnight_mulcher"));
    });

    it("earns inbox_compost when inbox_cleared is true", async () => {
      const client = createFakeSupabaseClient(EMPTY_TABLES);
      const keys = await findEligibleBadgeKeys(client, "user-1", {
        ...BASE_PROGRESS,
        client_events: { inbox_cleared: true },
      });
      assert(keys.includes("inbox_compost"));
    });

    it("earns plant_texted_back when notification_settings_saved is true", async () => {
      const client = createFakeSupabaseClient(EMPTY_TABLES);
      const keys = await findEligibleBadgeKeys(client, "user-1", {
        ...BASE_PROGRESS,
        client_events: { notification_settings_saved: true },
      });
      assert(keys.includes("plant_texted_back"));
    });

    it("does not earn plant_texted_back without notification_settings_saved", async () => {
      const client = createFakeSupabaseClient(EMPTY_TABLES);
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(!keys.includes("plant_texted_back"));
    });
  });

  describe("plant collection badges", () => {
    it("earns accidental_collector with 4 or more plants", async () => {
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        plants: {
          data: [
            { id: 1, imageUrl: null, species_id: null },
            { id: 2, imageUrl: null, species_id: null },
            { id: 3, imageUrl: null, species_id: null },
            { id: 4, imageUrl: null, species_id: null },
          ],
        },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(keys.includes("accidental_collector"));
    });

    it("does not earn accidental_collector with exactly 3 plants", async () => {
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        plants: {
          data: [
            { id: 1, imageUrl: null, species_id: null },
            { id: 2, imageUrl: null, species_id: null },
            { id: 3, imageUrl: null, species_id: null },
          ],
        },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(!keys.includes("accidental_collector"));
    });

    it("earns latin_name_dropper when any plant has a species linked", async () => {
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        plants: { data: [{ id: 1, imageUrl: null, species_id: "monstera-deliciosa" }] },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(keys.includes("latin_name_dropper"));
    });

    it("earns influencer_garden when 3 or more plants have photos", async () => {
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        plants: {
          data: [
            { id: 1, imageUrl: "img1.jpg", species_id: null },
            { id: 2, imageUrl: "img2.jpg", species_id: null },
            { id: 3, imageUrl: "img3.jpg", species_id: null },
          ],
        },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(keys.includes("influencer_garden"));
    });

    it("does not earn influencer_garden with fewer than 3 photos", async () => {
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        plants: {
          data: [
            { id: 1, imageUrl: "img1.jpg", species_id: null },
            { id: 2, imageUrl: null, species_id: null },
          ],
        },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(!keys.includes("influencer_garden"));
    });
  });

  describe("profile badge", () => {
    it("earns face_of_the_garden when the user has a nickname and avatar", async () => {
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        profiles: {
          data: { nickname: "Fernanda", avatar_url: "https://example.com/avatar.jpg" },
        },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(keys.includes("face_of_the_garden"));
    });

    it("does not earn face_of_the_garden with a blank nickname", async () => {
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        profiles: {
          data: { nickname: "   ", avatar_url: "https://example.com/avatar.jpg" },
        },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(!keys.includes("face_of_the_garden"));
    });

    it("does not earn face_of_the_garden without an avatar", async () => {
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        profiles: { data: { nickname: "Fernanda", avatar_url: null } },
      });
      const keys = await findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS);
      assert(!keys.includes("face_of_the_garden"));
    });
  });

  describe("error handling", () => {
    it("rethrows a DB error from any parallel query", async () => {
      const client = createFakeSupabaseClient({
        ...EMPTY_TABLES,
        plants: { data: null, error: new Error("plants table unavailable") },
      });
      await assertRejects(
        () => findEligibleBadgeKeys(client, "user-1", BASE_PROGRESS),
        Error,
        "plants table unavailable",
      );
    });
  });
});

// ---------------------------------------------------------------------------
// getEligibleBadgeKeys on its own
// ---------------------------------------------------------------------------

/** Builds badge facts for an account with nothing yet, with any field overridden. */
function buildBadgeFacts(overrides: Partial<BadgeFacts> = {}): BadgeFacts {
  return {
    plantCount: 0,
    plantWithSpeciesCount: 0,
    plantWithPhotoCount: 0,
    sensorCount: 0,
    linkedSensorCount: 0,
    calibratedSensorCount: 0,
    wateringAlertWaitsMs: [],
    resolvedOfflineAlertCount: 0,
    hasRechargedBattery: false,
    monitoredPlantCount: 0,
    areAllMonitoredPlantsHealthy: false,
    isProfileComplete: false,
    clientEvents: {},
    healthyStreakDays: 0,
    ...overrides,
  };
}

const HOUR_MS = 60 * 60 * 1000;

describe("getEligibleBadgeKeys", () => {
  it("gives no badges for an account with nothing yet", () => {
    assertEquals(getEligibleBadgeKeys(buildBadgeFacts()), []);
  });

  it("gives fully_rooted_not_emotionally only with a plant, a linked sensor and a calibrated sensor", () => {
    const complete = buildBadgeFacts({ plantCount: 1, sensorCount: 1, linkedSensorCount: 1, calibratedSensorCount: 1 });
    assertEquals(getEligibleBadgeKeys(complete), [
      "hello_my_name_is",
      "stalking_fern_legally",
      "matchmaker_of_moisture",
      "dirt_whisperer_initiate",
      "fully_rooted_not_emotionally",
    ]);
    const uncalibrated = buildBadgeFacts({ plantCount: 1, sensorCount: 1, linkedSensorCount: 1 });
    assert(!getEligibleBadgeKeys(uncalibrated).includes("fully_rooted_not_emotionally"));
  });

  it("judges each watering wait for the quick and the comeback badges", () => {
    assertEquals(getEligibleBadgeKeys(buildBadgeFacts({ wateringAlertWaitsMs: [48 * HOUR_MS] })), ["hydration_hero"]);
    assertEquals(getEligibleBadgeKeys(buildBadgeFacts({ wateringAlertWaitsMs: [72 * HOUR_MS] })), ["the_comeback_kid"]);
    assertEquals(getEligibleBadgeKeys(buildBadgeFacts({ wateringAlertWaitsMs: [60 * HOUR_MS] })), []);
  });

  it("gives all_green_no_envy only when two or more monitored plants are all healthy", () => {
    const oneHealthyPlant = buildBadgeFacts({ monitoredPlantCount: 1, areAllMonitoredPlantsHealthy: true });
    const twoHealthyPlants = buildBadgeFacts({ monitoredPlantCount: 2, areAllMonitoredPlantsHealthy: true });
    const twoPlantsOneUnhealthy = buildBadgeFacts({ monitoredPlantCount: 2, areAllMonitoredPlantsHealthy: false });
    assertEquals(getEligibleBadgeKeys(oneHealthyPlant), []);
    assertEquals(getEligibleBadgeKeys(twoHealthyPlants), ["all_green_no_envy"]);
    assertEquals(getEligibleBadgeKeys(twoPlantsOneUnhealthy), []);
  });

  it("gives the collection badges at four plants, one species and three photos", () => {
    assertEquals(
      getEligibleBadgeKeys(buildBadgeFacts({ plantCount: 4, plantWithSpeciesCount: 1, plantWithPhotoCount: 3 })),
      ["hello_my_name_is", "accidental_collector", "latin_name_dropper", "influencer_garden"],
    );
    assertEquals(getEligibleBadgeKeys(buildBadgeFacts({ plantCount: 3, plantWithPhotoCount: 2 })), ["hello_my_name_is"]);
  });

  it("gives the badges for an offline alert, a recharge and a complete profile", () => {
    assertEquals(
      getEligibleBadgeKeys(
        buildBadgeFacts({ resolvedOfflineAlertCount: 1, hasRechargedBattery: true, isProfileComplete: true }),
      ),
      ["back_from_the_mulch", "juice_box_refiller", "face_of_the_garden"],
    );
  });

  it("gives a client event badge only for an event recorded as true", () => {
    assertEquals(
      getEligibleBadgeKeys(buildBadgeFacts({ clientEvents: { weather_city_set: true, inbox_cleared: "yes" } })),
      ["cloud_oracle"],
    );
  });

  it("gives each streak badge once the streak reaches its days", () => {
    assertEquals(getEligibleBadgeKeys(buildBadgeFacts({ healthyStreakDays: 6 })), []);
    assertEquals(getEligibleBadgeKeys(buildBadgeFacts({ healthyStreakDays: 7 })), ["seven_days_without_drama"]);
    assertEquals(getEligibleBadgeKeys(buildBadgeFacts({ healthyStreakDays: 30 })), [
      "seven_days_without_drama",
      "photosynthesis_stan",
    ]);
  });
});
