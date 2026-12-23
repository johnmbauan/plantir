import { describe, it, expect } from 'vitest';
import { buildPlant } from '@/test/builders/plant';
import type { Translate } from '@/i18n/translate';
import type { PlantSnooze } from '@/types';
import { getSnoozeTimeLeftLabel, isReadingStale, isRemindedLater } from './plantRowStatus';

const NOW_MS = new Date('2026-07-22T12:00:00.000Z').getTime();
const t = ((key: string, values?: Record<string, unknown>) =>
  values ? `${key} ${JSON.stringify(values)}` : key) as Translate;
const remindedLater: PlantSnooze = {
  reason: 'later',
  snoozedAt: '2026-07-22T11:00:00.000Z',
  snoozedUntil: '2026-07-23T11:00:00.000Z',
};

describe('getSnoozeTimeLeftLabel', () => {
  it('says the hours left when an hour or more is left', () => {
    expect(getSnoozeTimeLeftLabel('2026-07-23T11:00:00.000Z', t, NOW_MS)).toBe(
      'plantLeaderboard.hoursLeft {"hours":23}',
    );
  });

  it('says the minutes left when less than an hour is left', () => {
    expect(getSnoozeTimeLeftLabel('2026-07-22T12:45:30.000Z', t, NOW_MS)).toBe(
      'plantLeaderboard.minutesLeft {"minutes":45}',
    );
  });

  it('says the snooze is expiring once its time has come', () => {
    expect(getSnoozeTimeLeftLabel('2026-07-22T12:00:00.000Z', t, NOW_MS)).toBe('plantLeaderboard.expiring');
  });
});

describe('isRemindedLater', () => {
  it('is true for a "later" snooze that still runs', () => {
    expect(isRemindedLater(remindedLater, NOW_MS)).toBe(true);
  });

  it('is false once the snooze time has passed', () => {
    expect(isRemindedLater({ ...remindedLater, snoozedUntil: '2026-07-22T11:30:00.000Z' }, NOW_MS)).toBe(false);
  });

  it('is false for a snooze that comes from a reported watering', () => {
    expect(isRemindedLater({ ...remindedLater, reason: 'watered' }, NOW_MS)).toBe(false);
  });

  it('is false without a snooze', () => {
    expect(isRemindedLater(undefined, NOW_MS)).toBe(false);
  });
});

describe('isReadingStale', () => {
  const eightHours = 28_800;

  it('is false for a reading within the reporting interval', () => {
    const plant = buildPlant({ lastMeasuredAt: '2026-07-22T11:00:00.000Z', sleepDurationSeconds: eightHours });
    expect(isReadingStale(plant, NOW_MS)).toBe(false);
  });

  it('is true for a reading older than the reporting interval', () => {
    const plant = buildPlant({ lastMeasuredAt: '2026-07-22T02:00:00.000Z', sleepDurationSeconds: eightHours });
    expect(isReadingStale(plant, NOW_MS)).toBe(true);
  });

  it('is true for an offline plant, however recent its reading', () => {
    const plant = buildPlant({
      statuses: ['OFFLINE'],
      lastMeasuredAt: '2026-07-22T11:30:00.000Z',
      sleepDurationSeconds: eightHours,
    });
    expect(isReadingStale(plant, NOW_MS)).toBe(true);
  });

  it('is true for a plant that never sent a reading', () => {
    expect(isReadingStale(buildPlant({ lastMeasuredAt: null }), NOW_MS)).toBe(true);
  });

  it('is false when the reporting interval is unknown', () => {
    const plant = buildPlant({ lastMeasuredAt: '2026-07-01T00:00:00.000Z', sleepDurationSeconds: null });
    expect(isReadingStale(plant, NOW_MS)).toBe(false);
  });
});
