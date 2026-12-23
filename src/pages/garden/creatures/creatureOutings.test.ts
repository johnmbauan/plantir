import { describe, expect, it } from 'vitest';
import type { BondEvent, UserDiscovery, UserExpedition } from '@/services/expeditionService';
import { buildOutingRows, type OutingWording } from './creatureOutings';

const wording: OutingWording = {
  untitled: 'An outing',
  bondGrew: 'The bond grew.',
  translate: (key, options) => (options ? `${key} ${JSON.stringify(options)}` : key),
  hasText: (key) => key === 'garden.destinations.first_outing.name',
  formatDate: (iso) => `on ${iso.slice(0, 10)}`,
};

const welcomed: UserExpedition = {
  id: 'e1',
  destinationId: 'first_outing',
  durationKey: 'instant',
  team: ['hello_my_name_is'],
  startedAt: '2026-09-23T00:00:00Z',
  returnsAt: '2026-09-24T00:00:00Z',
  status: 'welcomed',
  outcome: null,
};

/** Builds a bond event from an expedition, with the subject it points at. */
function buildExpeditionEvent(id: string, subjectId: string): BondEvent {
  return {
    id,
    achievementKey: 'hello_my_name_is',
    source: 'expedition',
    points: 20,
    reasonCode: 'expedition',
    subjectId,
    createdAt: '2026-09-24T00:00:00Z',
  };
}

/** Builds a bond event from looking after plants, for the given reason. */
function buildCareEvent(id: string, reasonCode: string, createdAt: string): BondEvent {
  return { id, achievementKey: 'hello_my_name_is', source: 'care', points: 8, reasonCode, subjectId: '1', createdAt };
}

/** Builds a discovery that the given expedition brought back. */
function buildDiscovery(discoveryId: string, expeditionId: string): UserDiscovery {
  return { discoveryId, expeditionId, unlockedAt: '2026-09-24T00:00:00Z' };
}

describe('buildOutingRows', () => {
  it('names what an expedition found, once, and dates it from its return', () => {
    const rows = buildOutingRows(
      [welcomed],
      [buildExpeditionEvent('ev1', 'e1')],
      [buildDiscovery('first_outing_pebble', 'e1'), buildDiscovery('first_outing_feather', 'e1')],
      wording,
    );

    expect(rows).toEqual([
      {
        key: 'e1',
        title: 'garden.destinations.first_outing.name',
        happenedAt: '2026-09-24T00:00:00Z',
        date: 'on 2026-09-24',
        outcome:
          'garden.profile.found {"items":"garden.discoveries.first_outing_pebble common.and garden.discoveries.first_outing_feather"}',
      },
    ]);
  });

  it('says the bond grew when an expedition found nothing, matching the event by its trail', () => {
    const rows = buildOutingRows([welcomed], [buildExpeditionEvent('ev1', 'first_outing')], [], wording);

    expect(rows).toHaveLength(1);
    expect(rows[0].outcome).toBe('The bond grew.');
  });

  it('gives no outcome for an expedition that neither found anything nor grew the bond', () => {
    const rows = buildOutingRows([welcomed], [], [], wording);

    expect(rows[0].outcome).toBeNull();
  });

  it('lists a care event with its reason and no outcome', () => {
    const rows = buildOutingRows([], [buildCareEvent('care1', 'care_profile', '2026-09-24T00:00:00Z')], [], wording);

    expect(rows).toEqual([
      {
        key: 'care1',
        title: 'garden.bondReasons.care_profile {"defaultValue":"care_profile"}',
        happenedAt: '2026-09-24T00:00:00Z',
        date: 'on 2026-09-24',
        outcome: null,
      },
    ]);
  });

  it('puts the latest outing first, whether it was an expedition or care', () => {
    const rows = buildOutingRows(
      [welcomed],
      [buildCareEvent('care1', 'care_watering', '2026-09-26T00:00:00Z')],
      [],
      wording,
    );

    expect(rows.map((row) => row.key)).toEqual(['care1', 'e1']);
  });

  it('lists bond growth from an expedition missing from the history on its own line, without inventing a trail', () => {
    const rows = buildOutingRows([], [buildExpeditionEvent('ev-unknown', 'exp-uuid-not-a-trail')], [], wording);

    expect(rows).toEqual([
      expect.objectContaining({ key: 'ev-unknown', title: 'An outing', outcome: 'The bond grew.' }),
    ]);
  });

  it('keeps an unnamed trail as a single outing, dated from when it started', () => {
    const rows = buildOutingRows([{ ...welcomed, destinationId: 'unknown_trail', returnsAt: '' }], [], [], wording);

    expect(rows).toEqual([
      expect.objectContaining({ title: 'An outing', happenedAt: '2026-09-23T00:00:00Z', date: 'on 2026-09-23' }),
    ]);
  });

  it('lists at most the six latest expeditions of the history', () => {
    const history = Array.from({ length: 8 }, (_, index) => ({ ...welcomed, id: `e${index}` }));

    expect(buildOutingRows(history, [], [], wording)).toHaveLength(6);
  });
});
