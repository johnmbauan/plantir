import { describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import { ALLOWED_CLIENT_EVENTS, isClientEventKey } from "../../../_shared/domain/clientEvents.ts";

describe("isClientEventKey", () => {
  it("accepts every allowed event", () => {
    for (const key of ALLOWED_CLIENT_EVENTS) {
      assertEquals(isClientEventKey(key), true, key);
    }
  });

  it("refuses keys the app may not report", () => {
    assertEquals(isClientEventKey("healthy_streak_days"), false);
    assertEquals(isClientEventKey(""), false);
  });
});
