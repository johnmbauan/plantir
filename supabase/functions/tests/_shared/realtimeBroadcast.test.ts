import { afterEach, beforeEach, describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import { assertSpyCalls, stub } from "jsr:@std/testing/mock";
import { broadcastToUser } from "../../_shared/realtimeBroadcast.ts";
import { stubEnv } from "../utils/supabase_env.ts";

const ENV = { SUPABASE_URL: "https://test.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "service-key" };

describe("broadcastToUser", () => {
  let restoreEnv: () => void;
  beforeEach(() => {
    restoreEnv = stubEnv(ENV);
  });
  afterEach(() => restoreEnv());

  it("posts the event to the user's private channel with the service role key", async () => {
    using fetchStub = stub(globalThis, "fetch", () => Promise.resolve(new Response("{}")));
    await broadcastToUser("user-1", "notification_created", { id: BigInt(7) });

    const [url, init] = fetchStub.calls[0].args as [string, RequestInit];
    assertEquals(url, "https://test.supabase.co/realtime/v1/api/broadcast");
    assertEquals((init.headers as Record<string, string>).Authorization, "Bearer service-key");
    assertEquals(JSON.parse(String(init.body)), {
      messages: [{ topic: "user:user-1", event: "notification_created", payload: { id: 7 }, private: true }],
    });
  });

  it("logs a refused broadcast without throwing", async () => {
    using _fetch = stub(globalThis, "fetch", () => Promise.resolve(new Response("nope", { status: 500 })));
    using errorStub = stub(console, "error", () => {});
    await broadcastToUser("user-1", "notification_created", {});
    assertEquals(errorStub.calls[0].args, ["Realtime broadcast error:", "nope"]);
  });

  it("logs a network failure without throwing", async () => {
    using _fetch = stub(globalThis, "fetch", () => Promise.reject(new Error("offline")));
    using errorStub = stub(console, "error", () => {});
    await broadcastToUser("user-1", "notification_created", {});
    assertEquals(errorStub.calls[0].args[0], "Realtime broadcast failed:");
  });

  it("skips the broadcast when the project URL or key is missing", async () => {
    restoreEnv();
    restoreEnv = stubEnv({});
    using fetchStub = stub(globalThis, "fetch", () => Promise.resolve(new Response("{}")));
    using _error = stub(console, "error", () => {});
    await broadcastToUser("user-1", "notification_created", {});
    assertSpyCalls(fetchStub, 0);
  });
});
