import { describe, expect, it } from "vitest";
import type { UserExpedition } from "@/services/expeditionService";
import { findLatestReturn } from "./findLatestReturn";

function buildExpedition(overrides: Partial<UserExpedition>): UserExpedition {
  return {
    id: "e1",
    destinationId: "first_outing",
    durationKey: "instant",
    team: ["hello_my_name_is"],
    startedAt: "2026-12-15T09:00:00Z",
    returnsAt: "2026-12-15T09:00:00Z",
    status: "welcomed",
    outcome: null,
    ...overrides,
  };
}

const firstWalk = buildExpedition({});
const mossLane = buildExpedition({ id: "e2", destinationId: "moss_lane", returnsAt: "2026-12-19T18:00:00Z" });
const stillOut = buildExpedition({ id: "e3", destinationId: "seed_hollow", returnsAt: "2026-12-25T18:00:00Z", status: "active" });

describe("findLatestReturn", () => {
  it("finds the welcomed expedition that came home last", () => {
    expect(findLatestReturn([firstWalk, mossLane, stillOut])?.id).toBe("e2");
  });

  it("returns null when no team has come home yet", () => {
    expect(findLatestReturn([stillOut])).toBeNull();
  });
});
