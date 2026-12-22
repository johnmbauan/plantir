import { describe, expect, it } from "vitest";
import type { UserExpedition } from "@/services/expeditionService";
import { findLatestReturn } from "./findLatestReturn";

function buildExpedition(overrides: Partial<UserExpedition>): UserExpedition {
  return {
    id: "e1",
    destination_id: "first_outing",
    duration_key: "instant",
    team: ["hello_my_name_is"],
    started_at: "2026-12-15T09:00:00Z",
    returns_at: "2026-12-15T09:00:00Z",
    status: "welcomed",
    outcome: null,
    ...overrides,
  };
}

const firstWalk = buildExpedition({});
const mossLane = buildExpedition({ id: "e2", destination_id: "moss_lane", returns_at: "2026-12-19T18:00:00Z" });
const stillOut = buildExpedition({ id: "e3", destination_id: "seed_hollow", returns_at: "2026-12-25T18:00:00Z", status: "active" });

describe("findLatestReturn", () => {
  it("finds the welcomed expedition that came home last", () => {
    expect(findLatestReturn([firstWalk, mossLane, stillOut])?.id).toBe("e2");
  });

  it("returns null when no team has come home yet", () => {
    expect(findLatestReturn([stillOut])).toBeNull();
  });
});
