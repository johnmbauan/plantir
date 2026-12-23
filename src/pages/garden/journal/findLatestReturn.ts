import type { UserExpedition } from "@/services/expeditionService";

/** Finds the expedition that came home most recently and was welcomed, or null when none has. */
export function findLatestReturn(expeditions: UserExpedition[]): UserExpedition | null {
  const welcomed = expeditions.filter((row) => row.status === "welcomed");
  if (welcomed.length === 0) return null;
  return welcomed.reduce((latest, row) => (Date.parse(row.returns_at) > Date.parse(latest.returns_at) ? row : latest));
}
