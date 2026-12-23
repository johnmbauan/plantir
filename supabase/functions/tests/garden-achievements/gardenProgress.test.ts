import { describe, it } from "jsr:@std/testing/bdd";
import { assert, assertEquals, assertRejects } from "jsr:@std/assert";
import {
  findOrCreateGardenProgress,
  getNextHealthyStreak,
  isNearAlertHour,
  writeClientEvent,
  writeDashboardVisit,
} from "../../garden-achievements/gardenProgress.ts";
import { HttpError } from "../../_shared/http.ts";
import { createFakeSupabaseClient } from "../utils/fake_supabase.ts";

const USER_ID = "user-1";

const PROGRESS = {
  user_id: USER_ID,
  last_dashboard_visit: null,
  last_all_healthy_date: null,
  healthy_streak_days: 0,
  client_events: { weather_city_set: true },
};

describe("findOrCreateGardenProgress", () => {
  it("returns the row that already exists", async () => {
    const admin = createFakeSupabaseClient({ user_garden_progress: { data: PROGRESS } });
    assertEquals(await findOrCreateGardenProgress(admin as never, USER_ID), PROGRESS);
  });

  it("creates the row when there is none", async () => {
    const admin = createFakeSupabaseClient({
      "user_garden_progress:1": { data: null },
      "user_garden_progress:2": { data: { ...PROGRESS, client_events: {} } },
    });
    assertEquals((await findOrCreateGardenProgress(admin as never, USER_ID)).client_events, {});
  });

  it("reads the row another call created when its own insert loses the race", async () => {
    const admin = createFakeSupabaseClient({
      "user_garden_progress:1": { data: null },
      "user_garden_progress:2": { data: null, error: { code: "23505" } },
      "user_garden_progress:3": { data: PROGRESS },
    });
    assertEquals(await findOrCreateGardenProgress(admin as never, USER_ID), PROGRESS);
  });

  it("rethrows a failed read", async () => {
    const admin = createFakeSupabaseClient({
      user_garden_progress: { data: null, error: new Error("read failed") },
    });
    await assertRejects(() => findOrCreateGardenProgress(admin as never, USER_ID), Error, "read failed");
  });
});

describe("writeClientEvent", () => {
  it("refuses an event the app may not report with a 400", async () => {
    const admin = createFakeSupabaseClient({});
    const error = await assertRejects(() => writeClientEvent(admin as never, USER_ID, "made_up"), HttpError);
    assertEquals(error.status, 400);
  });

  it("adds the event to the events already recorded", async () => {
    const admin = createFakeSupabaseClient({ user_garden_progress: { data: PROGRESS } });
    const progress = await writeClientEvent(admin as never, USER_ID, "inbox_cleared");
    assertEquals(progress.client_events, { weather_city_set: true, inbox_cleared: true });
  });
});

describe("writeDashboardVisit", () => {
  it("records an alert-hour visit when the account's alert hour is now", async () => {
    const currentUtcHour = new Date().getUTCHours();
    const admin = createFakeSupabaseClient({
      user_garden_progress: { data: PROGRESS },
      notification_settings: { data: { notification_hour: currentUtcHour, notification_timezone: "UTC" } },
    });
    const progress = await writeDashboardVisit(admin as never, USER_ID);
    assertEquals(progress.client_events.alert_hour_visit, true);
  });

  it("records no alert-hour visit when the account has no alert settings", async () => {
    const admin = createFakeSupabaseClient({
      user_garden_progress: { data: PROGRESS },
      notification_settings: { data: null },
    });
    const progress = await writeDashboardVisit(admin as never, USER_ID);
    assertEquals(progress.client_events, PROGRESS.client_events);
  });
});

describe("isNearAlertHour", () => {
  const noonUtc = new Date("2026-06-01T12:30:00Z");

  it("accepts a moment up to two hours either side of the alert hour", () => {
    assert(isNearAlertHour(noonUtc, 10, "UTC"));
    assert(isNearAlertHour(noonUtc, 14, "UTC"));
    assert(!isNearAlertHour(noonUtc, 15, "UTC"));
  });

  it("judges the hour in the account's time zone", () => {
    // 12:30 UTC is 14:30 in Rome in summer.
    assert(isNearAlertHour(noonUtc, 16, "Europe/Rome"));
    assert(!isNearAlertHour(noonUtc, 10, "Europe/Rome"));
  });

  it("wraps the window around midnight", () => {
    assert(isNearAlertHour(new Date("2026-06-01T23:10:00Z"), 1, "UTC"));
    assert(isNearAlertHour(new Date("2026-06-01T00:10:00Z"), 22, "UTC"));
  });

  it("counts an unknown time zone as not near, and a missing one as UTC", () => {
    assert(!isNearAlertHour(noonUtc, 12, "Not/AZone"));
    assert(isNearAlertHour(noonUtc, 12, null));
  });
});

describe("getNextHealthyStreak", () => {
  it("keeps a streak that already counted today", () => {
    assertEquals(
      getNextHealthyStreak({ last_all_healthy_date: "2026-06-02", healthy_streak_days: 5 }, "2026-06-02", "2026-06-01"),
      5,
    );
  });

  it("grows a streak that counted yesterday", () => {
    assertEquals(
      getNextHealthyStreak({ last_all_healthy_date: "2026-06-01", healthy_streak_days: 5 }, "2026-06-02", "2026-06-01"),
      6,
    );
  });

  it("starts a new streak after a gap", () => {
    assertEquals(
      getNextHealthyStreak({ last_all_healthy_date: "2026-05-20", healthy_streak_days: 5 }, "2026-06-02", "2026-06-01"),
      1,
    );
  });
});
