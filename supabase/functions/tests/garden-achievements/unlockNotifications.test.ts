import { afterEach, beforeEach, describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import { assertSpyCalls, stub } from "jsr:@std/testing/mock";
import { persistAndBroadcastUnlockNotifications } from "../../garden-achievements/unlockNotifications.ts";
import type { AchievementDefinition } from "../../garden-achievements/achievementTypes.ts";
import { createFakeSupabaseClient, type RecordedQueryCalls } from "../utils/fake_supabase.ts";
import { stubEnv } from "../utils/supabase_env.ts";

const USER_ID = "user-1";

/** Builds an achievement definition for the tests. */
function buildDefinition(key: string): AchievementDefinition {
  return {
    key,
    name: `${key} name`,
    description: `${key} description`,
    garden_element: "sprout",
    sort_order: 1,
    is_hidden: false,
  };
}

let restoreEnv: () => void;
beforeEach(() => {
  restoreEnv = stubEnv({ SUPABASE_URL: "https://test.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "service-key" });
});
afterEach(() => restoreEnv());

describe("persistAndBroadcastUnlockNotifications", () => {
  it("does nothing for an empty list", async () => {
    const recordedCalls: Record<string, RecordedQueryCalls> = {};
    const admin = createFakeSupabaseClient({}, { recordedCalls });
    await persistAndBroadcastUnlockNotifications(admin as never, USER_ID, []);
    assertEquals(recordedCalls.notifications, undefined);
  });

  it("adds an inbox notification and broadcasts it for each badge not yet announced", async () => {
    using fetchStub = stub(globalThis, "fetch", () => Promise.resolve(new Response(null, { status: 200 })));
    const recordedCalls: Record<string, RecordedQueryCalls> = {};
    const admin = createFakeSupabaseClient(
      {
        "notifications:1": { data: [{ payload: { achievementKey: "cloud_oracle" } }] },
        "notifications:2": { data: { id: "n-1", type: "achievement", title: "t", body: "b", payload: {} } },
      },
      { recordedCalls },
    );
    await persistAndBroadcastUnlockNotifications(admin as never, USER_ID, [
      buildDefinition("cloud_oracle"),
      buildDefinition("hello_my_name_is"),
    ]);
    assertEquals(recordedCalls.notifications.insertArgs, [
      {
        user_id: USER_ID,
        type: "achievement",
        title: "hello_my_name_is name",
        body: "hello_my_name_is description",
        payload: { achievementKey: "hello_my_name_is", garden_element: "sprout" },
      },
    ]);
    assertSpyCalls(fetchStub, 1);
  });

  it("skips the broadcast quietly when another call already stored the notification", async () => {
    using fetchStub = stub(globalThis, "fetch", () => Promise.resolve(new Response(null, { status: 200 })));
    using errorLog = stub(console, "error");
    const admin = createFakeSupabaseClient({
      "notifications:1": { data: [] },
      "notifications:2": { data: null, error: { code: "23505", message: "duplicate" } },
    });
    await persistAndBroadcastUnlockNotifications(admin as never, USER_ID, [buildDefinition("hello_my_name_is")]);
    assertSpyCalls(fetchStub, 0);
    assertSpyCalls(errorLog, 0);
  });

  it("logs any other insert error and carries on", async () => {
    using errorLog = stub(console, "error");
    const admin = createFakeSupabaseClient({
      "notifications:1": { data: [] },
      "notifications:2": { data: null, error: { code: "42P01", message: "missing table" } },
    });
    await persistAndBroadcastUnlockNotifications(admin as never, USER_ID, [buildDefinition("hello_my_name_is")]);
    assertSpyCalls(errorLog, 1);
  });
});
