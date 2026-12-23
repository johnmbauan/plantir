import "@/test/mocks/supabase";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  mockAuthenticatedUser,
  mockInvoke,
  resetSupabaseMocks,
  setupFromMocks,
} from "@/test/mocks/supabase";

vi.mock("@/utils/readSignedInUser", async () => {
  const actual = await vi.importActual<typeof import("@/utils/readSignedInUser")>("@/utils/readSignedInUser");
  return actual;
});

import {
  bootstrapSanctuary,
  cancelExpedition,
  departExpedition,
  fetchSanctuaryState,
  grantCareBonds,
  markIntroCompleted,
  welcomeExpedition,
} from "./expeditionService";

describe("expeditionService", () => {
  beforeEach(() => {
    resetSupabaseMocks();
    mockAuthenticatedUser();
    mockInvoke.mockResolvedValue({ data: { success: true }, error: null });
  });

  it("bootstraps the sanctuary", async () => {
    await bootstrapSanctuary();
    expect(mockInvoke).toHaveBeenCalledWith("garden-expeditions", {
      body: { action: "bootstrap" },
    });
  });

  it("grants care bonds without throwing", async () => {
    mockInvoke.mockResolvedValue({ data: { error: "nope" }, error: null });
    await expect(grantCareBonds()).resolves.toBeUndefined();
  });

  it("departs an expedition", async () => {
    mockInvoke.mockResolvedValue({
      data: { expeditionId: "e1", status: "active", instant: false },
      error: null,
    });
    await expect(departExpedition("moss_lane", "laterToday", ["hello_my_name_is"])).resolves.toEqual({
      expeditionId: "e1",
      status: "active",
      instant: false,
    });
  });

  it("cancels, welcomes, and marks intro", async () => {
    mockInvoke.mockResolvedValue({ data: { chapterKey: "moss_lane_ch1" }, error: null });
    await cancelExpedition("e1");
    await welcomeExpedition("e1");
    await markIntroCompleted();
    expect(mockInvoke).toHaveBeenCalledTimes(3);
  });

  it("throws when the edge function returns an error object", async () => {
    mockInvoke.mockResolvedValue({ data: { error: "busy" }, error: null });
    await expect(departExpedition("moss_lane", "laterToday", ["hello_my_name_is"])).rejects.toThrow("busy");
  });

  it("throws when the invoke transport fails", async () => {
    mockInvoke.mockResolvedValue({ data: null, error: new Error("network") });
    await expect(bootstrapSanctuary()).rejects.toThrow("network");
  });

  it("grants care bonds on success", async () => {
    mockInvoke.mockResolvedValue({ data: { ok: true }, error: null });
    await grantCareBonds();
    expect(mockInvoke).toHaveBeenCalledWith("garden-expeditions", {
      body: { action: "bootstrap" },
    });
  });

  it("loads the sanctuary rows and gives them the app's field names", async () => {
    setupFromMocks({
      user_creature_bonds: {
        data: [{ achievement_key: "hello_my_name_is", bond_points: 24, bond_level: 2, updated_at: "2026-09-24T00:00:00Z" }],
        error: null,
      },
      user_bond_events: {
        data: [{
          id: "b1",
          achievement_key: "hello_my_name_is",
          source: "care",
          points: 4,
          reason_code: "care_weather",
          subject_id: "weather",
          created_at: "2026-09-24T00:00:00Z",
        }],
        error: null,
      },
      user_expeditions: {
        data: [{
          id: "e1",
          destination_id: "moss_lane",
          duration_key: "laterToday",
          team: ["hello_my_name_is"],
          started_at: "2026-09-24T00:00:00Z",
          returns_at: "2026-09-24T08:00:00Z",
          status: "active",
          outcome: null,
        }],
        error: null,
      },
      user_discoveries: {
        data: [{ discovery_id: "moss_lane_map", expedition_id: "e1", unlocked_at: "2026-09-24T08:00:00Z" }],
        error: null,
      },
      user_sanctuary: { data: { intro_completed: true, visible_decoration_ids: ["lantern"], last_celebrated_tier: 1, last_welcomed_expedition_id: null }, error: null },
    });

    const state = await fetchSanctuaryState();

    expect(state).toEqual({
      bonds: [{ achievementKey: "hello_my_name_is", bondPoints: 24, bondLevel: 2, updatedAt: "2026-09-24T00:00:00Z" }],
      events: [{
        id: "b1",
        achievementKey: "hello_my_name_is",
        source: "care",
        points: 4,
        reasonCode: "care_weather",
        subjectId: "weather",
        createdAt: "2026-09-24T00:00:00Z",
      }],
      expeditions: [{
        id: "e1",
        destinationId: "moss_lane",
        durationKey: "laterToday",
        team: ["hello_my_name_is"],
        startedAt: "2026-09-24T00:00:00Z",
        returnsAt: "2026-09-24T08:00:00Z",
        status: "active",
        outcome: null,
      }],
      discoveries: [{ discoveryId: "moss_lane_map", expeditionId: "e1", unlockedAt: "2026-09-24T08:00:00Z" }],
      sanctuary: { introCompleted: true, visibleDecorationIds: ["lantern"], lastCelebratedTier: 1, lastWelcomedExpeditionId: null },
    });
  });

  it("defaults missing sanctuary collections", async () => {
    setupFromMocks({
      user_creature_bonds: { data: null, error: null },
      user_bond_events: { data: null, error: null },
      user_expeditions: { data: null, error: null },
      user_discoveries: { data: null, error: null },
      user_sanctuary: { data: null, error: null },
    });
    const state = await fetchSanctuaryState();
    expect(state.bonds).toEqual([]);
    expect(state.events).toEqual([]);
    expect(state.expeditions).toEqual([]);
    expect(state.discoveries).toEqual([]);
    expect(state.sanctuary).toBeNull();
  });

  it.each([
    ["user_creature_bonds", "bonds failed"],
    ["user_bond_events", "events failed"],
    ["user_expeditions", "expeditions failed"],
    ["user_discoveries", "discoveries failed"],
    ["user_sanctuary", "sanctuary failed"],
  ] as const)("throws when %s fails", async (table, message) => {
    setupFromMocks({
      user_creature_bonds: { data: [], error: table === "user_creature_bonds" ? new Error(message) : null },
      user_bond_events: { data: [], error: table === "user_bond_events" ? new Error(message) : null },
      user_expeditions: { data: [], error: table === "user_expeditions" ? new Error(message) : null },
      user_discoveries: { data: [], error: table === "user_discoveries" ? new Error(message) : null },
      user_sanctuary: { data: null, error: table === "user_sanctuary" ? new Error(message) : null },
    });
    await expect(fetchSanctuaryState()).rejects.toThrow(message);
  });
});
