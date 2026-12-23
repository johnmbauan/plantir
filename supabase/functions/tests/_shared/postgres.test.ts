import { afterEach, beforeEach, describe, it } from "jsr:@std/testing/bdd";
import { assertEquals, assertRejects } from "jsr:@std/assert";
import { assertSpyCalls, spy, stub } from "jsr:@std/testing/mock";
import { Pool } from "postgres";
import { withDatabaseConnection } from "../../_shared/postgres.ts";
import { stubEnv } from "../utils/supabase_env.ts";

const DATABASE_URL = "postgres://test:test@localhost:5432/test";

/** Stubs the pool so no real connection opens, and returns the spies to check. */
function stubPool() {
  const release = spy(() => {});
  const connection = { queryObject: async () => ({ rows: [] }), release };
  const connectStub = stub(Pool.prototype, "connect", async () => connection as never);
  const endStub = stub(Pool.prototype, "end", async () => {});
  return {
    connection,
    release,
    endStub,
    [Symbol.dispose]() {
      connectStub.restore();
      endStub.restore();
    },
  };
}

describe("withDatabaseConnection", () => {
  // The pool reads optional settings such as PGAPPNAME from the environment.
  let restoreEnv: () => void;
  beforeEach(() => {
    restoreEnv = stubEnv({});
  });
  afterEach(() => restoreEnv());

  it("runs the work on a connection and returns its result", async () => {
    using pool = stubPool();
    const result = await withDatabaseConnection(DATABASE_URL, async (connection) => {
      assertEquals(connection, pool.connection as never);
      return 42;
    });
    assertEquals(result, 42);
    assertSpyCalls(pool.release, 1);
    assertSpyCalls(pool.endStub, 1);
  });

  it("releases the connection and closes the pool when the work throws", async () => {
    using pool = stubPool();
    await assertRejects(
      () => withDatabaseConnection(DATABASE_URL, () => Promise.reject(new Error("boom"))),
      Error,
      "boom",
    );
    assertSpyCalls(pool.release, 1);
    assertSpyCalls(pool.endStub, 1);
  });
});
