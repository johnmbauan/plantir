import { describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import {
  buildCareGrants,
  buildMilestoneCelebration,
  type CareRecords,
  grantCareBonds,
} from "../../garden-expeditions/care.ts";
import { createFakeSupabaseClient, type RecordedQueryCalls } from "../utils/fake_supabase.ts";

const USER_ID = "user-1";

const ALL_KEYS = [
  "hello_my_name_is",
  "latin_name_dropper",
  "influencer_garden",
  "stalking_fern_legally",
  "matchmaker_of_moisture",
  "dirt_whisperer_initiate",
  "hydration_hero",
  "the_comeback_kid",
  "back_from_the_mulch",
  "plant_texted_back",
  "cloud_oracle",
  "inbox_compost",
  "time_traveler",
  "midnight_mulcher",
  "face_of_the_garden",
  "seven_days_without_drama",
  "photosynthesis_stan",
  "all_green_no_envy",
];

/** Builds care records for an account with nothing yet, with any field overridden. */
function buildCareRecords(overrides: Partial<CareRecords> = {}): CareRecords {
  return {
    plants: [],
    devices: [],
    profile: null,
    resolvedWateringAlerts: [],
    resolvedOfflineAlerts: [],
    clientEvents: {},
    healthyStreakDays: 0,
    ...overrides,
  };
}

/** Lists each grant as "badge|reason|subject", which is how the bond ledger tells grants apart. */
function listGrantKeys(grants: Array<{ achievementKey: string; reasonCode: string; subjectId?: string }>) {
  return grants.map((grant) => `${grant.achievementKey}|${grant.reasonCode}|${grant.subjectId}`);
}

const FULL_RECORDS = buildCareRecords({
  plants: [{ id: 11, imageUrl: "photo.jpg", species_id: 4 }],
  devices: [
    { id: 21, plantId: 11, humidity_sensors_config: { calibrated_at: "2026-01-01T00:00:00Z" } },
    { id: 22, plantId: null, humidity_sensors_config: [{ calibrated_at: "2026-01-02T00:00:00Z" }] },
  ],
  profile: { nickname: "Ada", avatar_url: "https://img" },
  resolvedWateringAlerts: [
    { id: "w-fast", created_at: "2026-01-01T00:00:00Z", resolved_at: "2026-01-02T00:00:00Z" },
    { id: "w-slow", created_at: "2026-01-01T00:00:00Z", resolved_at: "2026-01-05T00:00:00Z" },
    { id: "w-open", created_at: "2026-01-01T00:00:00Z", resolved_at: null },
  ],
  resolvedOfflineAlerts: [{ id: "off-1" }],
  clientEvents: {
    notification_settings_saved: true,
    weather_city_set: true,
    inbox_cleared: true,
    viewed_30d_history: true,
    alert_hour_visit: true,
  },
  healthyStreakDays: 30,
});

const FULL_GRANT_KEYS = [
  "hello_my_name_is|care_plant|11",
  "latin_name_dropper|care_species|11",
  "influencer_garden|care_photo|11",
  "stalking_fern_legally|care_device|21",
  "matchmaker_of_moisture|care_link|21",
  "dirt_whisperer_initiate|care_calibration|21",
  "stalking_fern_legally|care_device|22",
  "dirt_whisperer_initiate|care_calibration|22",
  "hydration_hero|care_watering|w-fast",
  "the_comeback_kid|care_comeback|w-slow",
  "back_from_the_mulch|care_offline|off-1",
  "plant_texted_back|care_notifications|once",
  "cloud_oracle|care_weather|once",
  "inbox_compost|care_inbox|once",
  "time_traveler|care_history|once",
  "midnight_mulcher|care_history|once",
  "face_of_the_garden|care_profile|once",
  "seven_days_without_drama|care_healthy|streak-30",
  "photosynthesis_stan|care_healthy|streak-30",
  "all_green_no_envy|care_healthy|healthy-once",
];

describe("buildCareGrants", () => {
  it("grants every piece of care that earned an unlocked badge, with 8 points each", () => {
    const grants = buildCareGrants(FULL_RECORDS, new Set(ALL_KEYS));
    assertEquals(listGrantKeys(grants), FULL_GRANT_KEYS);
    assertEquals(new Set(grants.map((grant) => grant.points)), new Set([8]));
    assertEquals(new Set(grants.map((grant) => grant.source)), new Set(["care"]));
  });

  it("grants nothing for badges that are not unlocked", () => {
    const grants = buildCareGrants(FULL_RECORDS, new Set(["hello_my_name_is"]));
    assertEquals(listGrantKeys(grants), ["hello_my_name_is|care_plant|11"]);
  });

  it("grants no profile care for a blank nickname", () => {
    const records = buildCareRecords({ profile: { nickname: "  ", avatar_url: "https://img" } });
    assertEquals(buildCareGrants(records, new Set(ALL_KEYS)), []);
  });

  it("grants the 7-day streak but not the 30-day one after a week", () => {
    const grants = buildCareGrants(buildCareRecords({ healthyStreakDays: 7 }), new Set(ALL_KEYS));
    assertEquals(listGrantKeys(grants), [
      "seven_days_without_drama|care_healthy|streak-7",
      "all_green_no_envy|care_healthy|healthy-once",
    ]);
  });
});

describe("buildMilestoneCelebration", () => {
  it("gives every unlocked creature milestone points for a new tier", () => {
    const celebration = buildMilestoneCelebration(new Set(["hello_my_name_is", "cloud_oracle"]), 0);
    assertEquals(celebration?.tier, 1);
    assertEquals(listGrantKeys(celebration?.grants ?? []), [
      "hello_my_name_is|milestone|tier-1",
      "cloud_oracle|milestone|tier-1",
    ]);
    assertEquals(celebration?.grants.every((grant) => grant.points === 6 && grant.source === "milestone"), true);
  });

  it("gives null when the tier was already celebrated", () => {
    assertEquals(buildMilestoneCelebration(new Set(["hello_my_name_is"]), 1), null);
  });
});

describe("grantCareBonds", () => {
  it("returns when the user has no unlocks", async () => {
    const recordedCalls: Record<string, RecordedQueryCalls> = {};
    const admin = createFakeSupabaseClient({ user_achievements: { data: [] } }, { recordedCalls });
    await grantCareBonds(admin as never, USER_ID);
    assertEquals(recordedCalls.user_bond_events, undefined);
  });

  it("records the care and milestone grants and the newly celebrated tier", async () => {
    const recordedCalls: Record<string, RecordedQueryCalls> = {};
    const admin = createFakeSupabaseClient(
      {
        user_achievements: { data: [{ achievement_key: "hello_my_name_is" }] },
        plants: { data: [{ id: 11, imageUrl: null, species_id: null }] },
        user_garden_progress: { data: { healthy_streak_days: 0, client_events: {} } },
        "user_sanctuary:1": { data: { last_celebrated_tier: 0 } },
        "user_sanctuary:2": { data: null },
        "user_bond_events:1": { data: [] },
        "user_bond_events:2": { data: null },
        "user_creature_bonds:1": { data: [] },
        "user_creature_bonds:2": { data: null },
      },
      { recordedCalls },
    );
    await grantCareBonds(admin as never, USER_ID);

    const insertedEvents = recordedCalls.user_bond_events.insertArgs[0] as Array<Record<string, unknown>>;
    assertEquals(
      insertedEvents.map((row) => `${row.achievement_key}|${row.reason_code}|${row.subject_id}|${row.points}`),
      ["hello_my_name_is|care_plant|11|8", "hello_my_name_is|milestone|tier-1|6"],
    );
    const sanctuaryUpsert = recordedCalls.user_sanctuary.upsertArgs[0] as Record<string, unknown>;
    assertEquals(sanctuaryUpsert.last_celebrated_tier, 1);
  });

  it("skips the milestone grant when the current tier was already celebrated", async () => {
    const recordedCalls: Record<string, RecordedQueryCalls> = {};
    const admin = createFakeSupabaseClient(
      {
        user_achievements: { data: [{ achievement_key: "hello_my_name_is" }] },
        user_garden_progress: { data: { healthy_streak_days: 0, client_events: {} } },
        user_sanctuary: { data: { last_celebrated_tier: 4 } },
      },
      { recordedCalls },
    );
    await grantCareBonds(admin as never, USER_ID);
    assertEquals(recordedCalls.user_sanctuary.upsertArgs, []);
    assertEquals(recordedCalls.user_bond_events, undefined);
  });
});
