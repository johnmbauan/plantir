import { afterAll, beforeAll, describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import { stub } from "jsr:@std/testing/mock";
import {
  evaluateUserAchievements,
  runDailyHealthyStreakSnapshot,
  trackClientEventAndEvaluate,
} from "../../garden-achievements/gardenAchievements.ts";
import { createFakeSupabaseClient, type RecordedQueryCalls } from "../utils/fake_supabase.ts";
import { stubEnv } from "../utils/supabase_env.ts";

const USER_ID = "user-1";

const PROGRESS = {
  user_id: USER_ID,
  last_dashboard_visit: null,
  last_all_healthy_date: null,
  healthy_streak_days: 0,
  client_events: {},
};

const HELLO_DEFINITION = {
  key: "hello_my_name_is",
  name: "Hello",
  description: "Add a plant",
  garden_element: "sprout",
  sort_order: 1,
  is_hidden: false,
};

// The unlock broadcast reads its keys from the environment; without them it only logs a skip.
let restoreEnv: () => void;
let silenceLog: { restore: () => void };
beforeAll(() => {
  restoreEnv = stubEnv({});
  silenceLog = stub(console, "log");
});
afterAll(() => {
  restoreEnv();
  silenceLog.restore();
});

describe("evaluateUserAchievements", () => {
  it("returns no badges and reads no facts when every badge is already earned", async () => {
    const recordedCalls: Record<string, RecordedQueryCalls> = {};
    const admin = createFakeSupabaseClient(
      {
        user_garden_progress: { data: PROGRESS },
        achievement_definitions: { data: [{ key: "hello_my_name_is" }] },
        user_achievements: { data: [{ achievement_key: "hello_my_name_is" }] },
      },
      { recordedCalls },
    );
    assertEquals(await evaluateUserAchievements(admin as never, USER_ID), []);
    assertEquals(recordedCalls.plants, undefined);
  });

  it("stores the newly earned badges and returns their definitions", async () => {
    const recordedCalls: Record<string, RecordedQueryCalls> = {};
    const admin = createFakeSupabaseClient(
      {
        user_garden_progress: { data: PROGRESS },
        "achievement_definitions:1": { data: [{ key: "hello_my_name_is" }, { key: "cloud_oracle" }] },
        "achievement_definitions:2": { data: [HELLO_DEFINITION] },
        "user_achievements:1": { data: [] },
        "user_achievements:2": { data: [{ achievement_key: "hello_my_name_is" }] },
        plants: { data: [{ id: 1, imageUrl: null, species_id: null }] },
        profiles: { data: null },
        "notifications:3": { data: [] },
        "notifications:4": { data: { id: "n-1", type: "achievement" } },
      },
      { recordedCalls },
    );
    assertEquals(await evaluateUserAchievements(admin as never, USER_ID), [HELLO_DEFINITION]);
    assertEquals(recordedCalls.user_achievements.upsertArgs, [
      [{ user_id: USER_ID, achievement_key: "hello_my_name_is" }],
    ]);
  });

  it("returns no badges when another call already stored them", async () => {
    const admin = createFakeSupabaseClient({
      user_garden_progress: { data: PROGRESS },
      achievement_definitions: { data: [{ key: "hello_my_name_is" }, { key: "cloud_oracle" }] },
      "user_achievements:1": { data: [] },
      "user_achievements:2": { data: [] },
      plants: { data: [{ id: 1, imageUrl: null, species_id: null }] },
      profiles: { data: null },
    });
    assertEquals(await evaluateUserAchievements(admin as never, USER_ID), []);
  });
});

describe("trackClientEventAndEvaluate", () => {
  it("records the event before it evaluates the badges", async () => {
    const recordedCalls: Record<string, RecordedQueryCalls> = {};
    const admin = createFakeSupabaseClient(
      {
        user_garden_progress: { data: PROGRESS },
        achievement_definitions: { data: [{ key: "cloud_oracle" }] },
        user_achievements: { data: [{ achievement_key: "cloud_oracle" }] },
      },
      { recordedCalls },
    );
    assertEquals(await trackClientEventAndEvaluate(admin as never, USER_ID, "weather_city_set"), []);
    assertEquals(recordedCalls.user_garden_progress.updateArgs, [{ client_events: { weather_city_set: true } }]);
  });
});

describe("runDailyHealthyStreakSnapshot", () => {
  const sensorConfig = { minHumidityThreshold: 30, sleepDurationSeconds: 3600 };

  it("skips accounts that have no monitored plants", async () => {
    const recordedCalls: Record<string, RecordedQueryCalls> = {};
    const admin = createFakeSupabaseClient(
      {
        "plants:1": { data: [{ user_id: USER_ID }, { user_id: USER_ID }] },
        user_garden_progress: { data: PROGRESS },
        devices: { data: [] },
      },
      { recordedCalls },
    );
    assertEquals(await runDailyHealthyStreakSnapshot(admin as never), { users: 1 });
    assertEquals(recordedCalls.user_garden_progress.updateArgs, []);
  });

  it("resets the streak when a monitored plant is not healthy", async () => {
    const recordedCalls: Record<string, RecordedQueryCalls> = {};
    const admin = createFakeSupabaseClient(
      {
        "plants:1": { data: [{ user_id: USER_ID }] },
        user_garden_progress: { data: { ...PROGRESS, healthy_streak_days: 4 } },
        devices: { data: [{ id: 1, plantId: 10, humidity_sensors_config: sensorConfig }] },
        humidity_measurements: { data: null },
      },
      { recordedCalls },
    );
    await runDailyHealthyStreakSnapshot(admin as never);
    assertEquals(recordedCalls.user_garden_progress.updateArgs, [{ healthy_streak_days: 0 }]);
  });

  it("grows the streak when every monitored plant was healthy yesterday and today", async () => {
    const todayUtc = new Date().toISOString().slice(0, 10);
    const yesterdayUtc = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const recordedCalls: Record<string, RecordedQueryCalls> = {};
    const admin = createFakeSupabaseClient(
      {
        "plants:1": { data: [{ user_id: USER_ID }] },
        user_garden_progress: {
          data: { ...PROGRESS, healthy_streak_days: 4, last_all_healthy_date: yesterdayUtc },
        },
        devices: { data: [{ id: 1, plantId: 10, humidity_sensors_config: sensorConfig }] },
        humidity_measurements: { data: { humidityPercentage: 60, createdAt: new Date().toISOString() } },
        achievement_definitions: { data: [{ key: "hello_my_name_is" }] },
        user_achievements: { data: [{ achievement_key: "hello_my_name_is" }] },
      },
      { recordedCalls },
    );
    await runDailyHealthyStreakSnapshot(admin as never);
    assertEquals(recordedCalls.user_garden_progress.updateArgs, [
      { healthy_streak_days: 5, last_all_healthy_date: todayUtc },
    ]);
  });
});
