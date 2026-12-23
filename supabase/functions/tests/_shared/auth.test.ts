import { afterEach, beforeEach, describe, it } from "jsr:@std/testing/bdd";
import { assertEquals, assertRejects } from "jsr:@std/assert";
import { stub } from "jsr:@std/testing/mock";
import { createServiceRoleClient, findSignedInCaller } from "../../_shared/auth.ts";
import { HttpError } from "../../_shared/http.ts";
import { authFail, authOk, routedFetch, stubEnv, TEST_AUTH_HEADER, TEST_ENV, TEST_USER_ID } from "../utils/supabase_env.ts";

let restoreEnv: () => void;
beforeEach(() => {
  restoreEnv = stubEnv(TEST_ENV);
});
afterEach(() => restoreEnv());

/** Builds a request signed with the given Authorization header, or none. */
function buildRequest(authorization?: string): Request {
  return new Request("https://edge.fn/test", {
    method: "POST",
    headers: authorization ? { Authorization: authorization } : {},
  });
}

describe("findSignedInCaller", () => {
  it("returns the user Supabase finds for the token", async () => {
    using _fetch = stub(globalThis, "fetch", routedFetch({ "/auth/v1/user": () => authOk() }));
    const { user, userClient } = await findSignedInCaller(buildRequest(TEST_AUTH_HEADER));
    assertEquals(user.id, TEST_USER_ID);
    assertEquals(typeof userClient.from, "function");
  });

  it("answers 401 when the request has no Authorization header", async () => {
    const error = await assertRejects(() => findSignedInCaller(buildRequest()), HttpError);
    assertEquals(error.status, 401);
  });

  it("answers 401 when Supabase rejects the token", async () => {
    using _fetch = stub(globalThis, "fetch", routedFetch({ "/auth/v1/user": () => authFail() }));
    const error = await assertRejects(() => findSignedInCaller(buildRequest(TEST_AUTH_HEADER)), HttpError);
    assertEquals(error.status, 401);
  });
});

describe("createServiceRoleClient", () => {
  it("creates a client when the project URL and service role key are set", () => {
    assertEquals(typeof createServiceRoleClient().from, "function");
  });

  it("answers 500 when the service role key is missing", () => {
    restoreEnv();
    restoreEnv = stubEnv({ ...TEST_ENV, SUPABASE_SERVICE_ROLE_KEY: undefined });
    using _error = stub(console, "error", () => {});
    let status = 0;
    try {
      createServiceRoleClient();
    } catch (error) {
      status = (error as HttpError).status;
    }
    assertEquals(status, 500);
  });
});
