import type { BondEvent, UserDiscovery, UserExpedition } from "@/services/expeditionService";
import { joinNamesAsList } from "@/utils/text";

/** Holds one line of the outings list: where the creature went or why the bond grew, when, and what it brought back. */
export interface OutingRow {
  key: string;
  title: string;
  happenedAt: string;
  date: string;
  outcome: string | null;
}

/** Holds the words and formats that building the outings list needs, so it can run outside a component. */
export interface OutingWording {
  untitled: string;
  bondGrew: string;
  translate: (key: string, options?: Record<string, unknown>) => string;
  hasText: (key: string) => boolean;
  formatDate: (iso: string) => string;
}

/** Gets the name of a trail, or null when the id is not a trail the app knows. */
function getTrailName(id: string, wording: OutingWording): string | null {
  const key = `garden.destinations.${id}.name`;
  return wording.hasText(key) ? wording.translate(key) || null : null;
}

/**
 * Builds the outings list, latest first.
 * - Each welcomed expedition appears once, with what it found or whether the bond grew.
 * - Bond growth from an expedition not in the history appears on its own line.
 * - Bond growth from looking after plants appears with its reason.
 */
export function buildOutingRows(
  history: UserExpedition[],
  events: BondEvent[],
  discoveries: UserDiscovery[],
  wording: OutingWording,
): OutingRow[] {
  const matchedEventIds = new Set<string>();
  const rows: OutingRow[] = history.slice(0, 6).map((row) => {
    const matched = events.filter(
      (event) => event.source === "expedition" && (event.subjectId === row.id || event.subjectId === row.destinationId),
    );
    for (const event of matched) matchedEventIds.add(event.id);
    const found = discoveries
      .filter((item) => item.expeditionId === row.id)
      .map((item) => wording.translate(`garden.discoveries.${item.discoveryId}`));
    const outcome = found.length > 0
      ? wording.translate("garden.profile.found", { items: joinNamesAsList(found, wording.translate("common.and")) })
      : matched.length > 0 ? wording.bondGrew : null;
    const happenedAt = row.returnsAt || row.startedAt;
    return {
      key: row.id,
      title: getTrailName(row.destinationId, wording) ?? wording.untitled,
      happenedAt,
      date: wording.formatDate(happenedAt),
      outcome,
    };
  });

  for (const event of events) {
    if (matchedEventIds.has(event.id)) continue;
    const isExpedition = event.source === "expedition";
    rows.push({
      key: event.id,
      title: isExpedition
        ? getTrailName(event.subjectId, wording) ?? wording.untitled
        : wording.translate(`garden.bondReasons.${event.reasonCode}`, { defaultValue: event.reasonCode }),
      happenedAt: event.createdAt,
      date: wording.formatDate(event.createdAt),
      outcome: isExpedition ? wording.bondGrew : null,
    });
  }

  return rows.sort((first, second) => second.happenedAt.localeCompare(first.happenedAt));
}
