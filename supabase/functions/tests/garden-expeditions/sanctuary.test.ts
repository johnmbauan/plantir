import { describe, it } from "jsr:@std/testing/bdd";
import { assertEquals, assertRejects } from "jsr:@std/assert";
import { assertSpyCalls, stub } from "jsr:@std/testing/mock";
import { stubEnv } from "../utils/supabase_env.ts";
import {
  bootstrapSanctuary,
  buildOutcomeHistory,
  cancelExpedition,
  completeDueExpeditions,
  setIntroCompleted,
  startExpedition,
  welcomeExpedition,
} from "../../garden-expeditions/sanctuary.ts";
import { createFakeSupabaseClient } from "../utils/fake_supabase.ts";

const USER_ID = "user-1";

const firstTeam = ["hello_my_name_is", "dirt_whisperer_initiate", "plant_texted_back"];
const mossTeam = ["hello_my_name_is", "stalking_fern_legally", "matchmaker_of_moisture"];

function unlockRows(keys: string[]) {
  return keys.map((achievement_key) => ({ achievement_key }));
}

describe("bootstrapSanctuary", () => {
  it("creates a sanctuary row and skips care when there are no unlocks", async () => {
    const admin = createFakeSupabaseClient({
      user_achievements: { data: [] },
      "user_sanctuary:1": { data: null },
      "user_sanctuary:2": { data: null },
    });
    await bootstrapSanctuary(admin as never, USER_ID);
  });

  it("ignores a unique-constraint race when inserting the sanctuary row", async () => {
    const admin = createFakeSupabaseClient({
      user_achievements: { data: [] },
      "user_sanctuary:1": { data: null },
      "user_sanctuary:2": { data: null, error: { message: "dup", code: "23505" } },
    });
    await bootstrapSanctuary(admin as never, USER_ID);
  });

  it("throws when inserting the sanctuary row fails", async () => {
    const admin = createFakeSupabaseClient({
      user_achievements: { data: [] },
      "user_sanctuary:1": { data: null },
      "user_sanctuary:2": { data: null, error: { message: "insert failed", code: "400" } },
    });
    await assertRejects(() => bootstrapSanctuary(admin as never, USER_ID));
  });

  it("skips insert when a sanctuary row already exists", async () => {
    const admin = createFakeSupabaseClient({
      user_achievements: { data: [] },
      user_sanctuary: { data: { user_id: USER_ID } },
    });
    await bootstrapSanctuary(admin as never, USER_ID);
  });
});

describe("depart", () => {
  it("rejects invalid teams and destinations", async () => {
    const admin = createFakeSupabaseClient({});
    await assertRejects(() => startExpedition(admin as never, USER_ID, "first_outing", "instant", []), Error, "Team must have exactly three creatures");
    await assertRejects(
      () => startExpedition(admin as never, USER_ID, "first_outing", "instant", ["a", "a", "b"]),
      Error,
      "Team members must be unique",
    );
    await assertRejects(() => startExpedition(admin as never, USER_ID, "nope", "instant", firstTeam), Error, "Unknown destination");
    await assertRejects(
      () => startExpedition(admin as never, USER_ID, "first_outing", "tomorrow", firstTeam),
      Error,
      "Duration is not available for this route",
    );
  });

  it("rejects locked destinations, locked creatures, and an already-open expedition", async () => {
    const tooFew = createFakeSupabaseClient({ user_achievements: { data: unlockRows(["hello_my_name_is"]) } });
    await assertRejects(
      () => startExpedition(tooFew as never, USER_ID, "moss_lane", "laterToday", mossTeam),
      Error,
      "Destination is not available yet",
    );

    const lockedMember = createFakeSupabaseClient({ user_achievements: { data: unlockRows(mossTeam.slice(0, 2).concat(["dirt_whisperer_initiate"])) } });
    await assertRejects(
      () => startExpedition(lockedMember as never, USER_ID, "moss_lane", "laterToday", mossTeam),
      Error,
      "Every team member must be unlocked",
    );

    const busy = createFakeSupabaseClient({
      user_achievements: { data: unlockRows(firstTeam) },
      user_expeditions: { data: { id: "open" } },
    });
    await assertRejects(
      () => startExpedition(busy as never, USER_ID, "first_outing", "instant", firstTeam),
      Error,
      "An expedition is already in progress",
    );
  });

  it("throws when listing unlocks fails", async () => {
    const admin = createFakeSupabaseClient({
      user_achievements: { data: null, error: { message: "unlocks down" } },
    });
    await assertRejects(() => startExpedition(admin as never, USER_ID, "first_outing", "instant", firstTeam));
  });

  it("departs an instant first outing and writes a return notice", async () => {
    const restoreEnv = stubEnv({ SUPABASE_URL: "https://test.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "service-key" });
    using fetchStub = stub(globalThis, "fetch", () => Promise.resolve(new Response("{}")));
    const admin = createFakeSupabaseClient({
      user_achievements: { data: unlockRows(firstTeam) },
      "user_expeditions:1": { data: null },
      user_discoveries: { data: [] },
      "user_expeditions:2": { data: [] },
      "user_expeditions:3": { data: { id: "exp-1" } },
      notifications: {
        data: {
          id: "n1",
          type: "expedition_returned",
          title: "Explorers returned",
          body: "Your explorers returned with something unusual.",
          payload: {},
          created_at: "2026-10-06T00:00:00Z",
        },
      },
    });
    assertEquals(await startExpedition(admin as never, USER_ID, "first_outing", "instant", firstTeam), {
      expeditionId: "exp-1",
      status: "ready",
      instant: true,
    });
    restoreEnv();
    assertSpyCalls(fetchStub, 1);
  });

  it("departs a timed expedition as active", async () => {
    const admin = createFakeSupabaseClient({
      user_achievements: { data: unlockRows(mossTeam) },
      "user_expeditions:1": { data: null },
      "user_expeditions:2": { data: { id: "exp-2" } },
    });
    assertEquals(await startExpedition(admin as never, USER_ID, "moss_lane", "laterToday", mossTeam), {
      expeditionId: "exp-2",
      status: "active",
      instant: false,
    });
  });

  it("throws when the expedition insert fails", async () => {
    const admin = createFakeSupabaseClient({
      user_achievements: { data: unlockRows(mossTeam) },
      "user_expeditions:1": { data: null },
      "user_expeditions:2": { data: null, error: { message: "insert failed" } },
    });
    await assertRejects(() => startExpedition(admin as never, USER_ID, "moss_lane", "laterToday", mossTeam));
  });
});

describe("completeDueExpeditions", () => {
  it("returns zero when nothing is due", async () => {
    const admin = createFakeSupabaseClient({ user_expeditions: { data: [] } });
    assertEquals(await completeDueExpeditions(admin as never), { completed: 0 });
  });

  it("throws when listing due expeditions fails", async () => {
    const admin = createFakeSupabaseClient({
      user_expeditions: { data: null, error: { message: "due down" } },
    });
    await assertRejects(() => completeDueExpeditions(admin as never));
  });

  it("skips unknown destinations and unclaimed rows", async () => {
    const unknown = createFakeSupabaseClient({
      user_expeditions: {
        data: [{ id: "x", user_id: USER_ID, destination_id: "ghost", duration_key: "laterToday", team: firstTeam }],
      },
    });
    assertEquals(await completeDueExpeditions(unknown as never), { completed: 0 });

    const unclaimed = createFakeSupabaseClient({
      "user_expeditions:1": {
        data: [{ id: "x", user_id: USER_ID, destination_id: "moss_lane", duration_key: "laterToday", team: mossTeam }],
      },
      "user_expeditions:2": { data: null },
    });
    assertEquals(await completeDueExpeditions(unclaimed as never), { completed: 0 });
  });

  it("throws when the claim update fails", async () => {
    const admin = createFakeSupabaseClient({
      "user_expeditions:1": {
        data: [{ id: "x", user_id: USER_ID, destination_id: "moss_lane", duration_key: "laterToday", team: mossTeam }],
      },
      "user_expeditions:2": { data: null, error: { message: "claim failed" } },
    });
    await assertRejects(() => completeDueExpeditions(admin as never));
  });

  it("completes a due expedition and skips external notice when disabled", async () => {
    const admin = createFakeSupabaseClient({
      "user_expeditions:1": {
        data: [{ id: "x", user_id: USER_ID, destination_id: "moss_lane", duration_key: "laterToday", team: mossTeam }],
      },
      "user_expeditions:2": { data: { id: "x" } },
      user_discoveries: { data: [] },
      "user_expeditions:3": { data: [] },
      "user_expeditions:4": { data: null },
      notifications: { data: null, error: { message: "dup", code: "23505" } },
      notification_settings: { data: { expedition_notifications_enabled: false } },
      "user_expeditions:5": { data: null },
    });
    assertEquals(await completeDueExpeditions(admin as never), { completed: 1 });
  });

  it("throws when writing the frozen outcome fails", async () => {
    const admin = createFakeSupabaseClient({
      "user_expeditions:1": {
        data: [{ id: "x", user_id: USER_ID, destination_id: "moss_lane", duration_key: "laterToday", team: mossTeam }],
      },
      "user_expeditions:2": { data: { id: "x" } },
      user_discoveries: { data: [] },
      "user_expeditions:3": { data: [] },
      "user_expeditions:4": { data: null, error: { message: "outcome failed" } },
    });
    await assertRejects(() => completeDueExpeditions(admin as never));
  });
});

describe("cancelExpedition", () => {
  it("cancels an active expedition", async () => {
    const admin = createFakeSupabaseClient({ user_expeditions: { data: { id: "e1" } } });
    await cancelExpedition(admin as never, USER_ID, "e1");
  });

  it("throws when nothing is active", async () => {
    const admin = createFakeSupabaseClient({ user_expeditions: { data: null } });
    await assertRejects(() => cancelExpedition(admin as never, USER_ID, "e1"), Error, "No active expedition to cancel");
  });

  it("throws on update errors", async () => {
    const admin = createFakeSupabaseClient({ user_expeditions: { data: null, error: { message: "cancel failed" } } });
    await assertRejects(() => cancelExpedition(admin as never, USER_ID, "e1"));
  });
});

describe("welcomeExpedition", () => {
  const readyOutcome = {
    chapterKey: "moss_lane_ch1",
    extraChapterKey: null,
    hookKey: "moss_lane_hook1",
    cast: { lead: "hello_my_name_is", scout: null, anchor: null },
    discoveryIds: ["moss_lane_map"],
    talentMatches: [],
    observations: [],
    bondGrants: [{ achievementKey: "hello_my_name_is", points: 20 }],
  };

  it("throws when the expedition is not ready", async () => {
    const missing = createFakeSupabaseClient({ user_expeditions: { data: null } });
    await assertRejects(() => welcomeExpedition(missing as never, USER_ID, "e1"), Error, "Expedition is not ready to welcome");

    const active = createFakeSupabaseClient({
      user_expeditions: { data: { id: "e1", destination_id: "moss_lane", outcome: readyOutcome, status: "active" } },
    });
    await assertRejects(() => welcomeExpedition(active as never, USER_ID, "e1"), Error, "Expedition is not ready to welcome");
  });

  it("throws when reading the expedition fails", async () => {
    const admin = createFakeSupabaseClient({ user_expeditions: { data: null, error: { message: "read failed" } } });
    await assertRejects(() => welcomeExpedition(admin as never, USER_ID, "e1"));
  });

  it("applies grants, discoveries, and marks the expedition welcomed", async () => {
    const admin = createFakeSupabaseClient({
      "user_expeditions:1": {
        data: { id: "e1", destination_id: "moss_lane", outcome: readyOutcome, status: "ready" },
      },
      "user_bond_events:1": { data: [] },
      "user_bond_events:2": { data: null },
      "user_creature_bonds:1": { data: [] },
      "user_creature_bonds:2": { data: null },
      notifications: { data: null },
      user_discoveries: { data: null },
      "user_expeditions:2": { data: null },
      user_sanctuary: { data: null },
    });
    assertEquals(await welcomeExpedition(admin as never, USER_ID, "e1"), readyOutcome);
  });

  it("skips discovery upserts when none were found", async () => {
    const outcome = { ...readyOutcome, discoveryIds: [] };
    const admin = createFakeSupabaseClient({
      "user_expeditions:1": {
        data: { id: "e1", destination_id: "first_outing", outcome, status: "ready" },
      },
      "user_bond_events:1": { data: [] },
      "user_bond_events:2": { data: null },
      "user_creature_bonds:1": { data: [] },
      "user_creature_bonds:2": { data: null },
      notifications: { data: null },
      "user_expeditions:2": { data: null },
      user_sanctuary: { data: null },
    });
    assertEquals(await welcomeExpedition(admin as never, USER_ID, "e1"), outcome);
  });

  it("throws when discovery upsert fails", async () => {
    const admin = createFakeSupabaseClient({
      "user_expeditions:1": {
        data: { id: "e1", destination_id: "moss_lane", outcome: readyOutcome, status: "ready" },
      },
      "user_bond_events:1": { data: [] },
      "user_bond_events:2": { data: null },
      "user_creature_bonds:1": { data: [] },
      "user_creature_bonds:2": { data: null },
      notifications: { data: null },
      user_discoveries: { data: null, error: { message: "discovery failed" } },
    });
    await assertRejects(() => welcomeExpedition(admin as never, USER_ID, "e1"));
  });

  it("throws when the welcome update fails", async () => {
    const outcome = { ...readyOutcome, discoveryIds: [] };
    const admin = createFakeSupabaseClient({
      "user_expeditions:1": {
        data: { id: "e1", destination_id: "moss_lane", outcome, status: "ready" },
      },
      "user_bond_events:1": { data: [] },
      "user_bond_events:2": { data: null },
      "user_creature_bonds:1": { data: [] },
      "user_creature_bonds:2": { data: null },
      notifications: { data: null },
      "user_expeditions:2": { data: null, error: { message: "welcome failed" } },
    });
    await assertRejects(() => welcomeExpedition(admin as never, USER_ID, "e1"));
  });
});

describe("setIntroCompleted", () => {
  it("upserts the intro flag", async () => {
    const admin = createFakeSupabaseClient({ user_sanctuary: { data: null } });
    await setIntroCompleted(admin as never, USER_ID, true);
    await setIntroCompleted(admin as never, USER_ID, false);
  });
});

describe("buildOutcomeHistory", () => {
  it("collects the trails walked, the visits and the chapters read on this destination", () => {
    const history = buildOutcomeHistory("moss_lane", ["d-1"], [
      { destination_id: "moss_lane", team: ["a", "b"], outcome: { chapterKey: "c1", extraChapterKey: "c2" } },
      { destination_id: "first_outing", team: ["c"], outcome: { chapterKey: "other" } },
      { destination_id: "moss_lane", team: null, outcome: null },
    ]);
    assertEquals(history.alreadyFound, new Set(["d-1"]));
    assertEquals(history.visitedKeys, new Set(["moss_lane:a", "moss_lane:b", "first_outing:c"]));
    assertEquals(history.visitIndex, 2);
    assertEquals(history.usedChapterKeys, new Set(["c1", "c2"]));
  });
});
