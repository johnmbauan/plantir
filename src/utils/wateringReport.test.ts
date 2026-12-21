import { describe, expect, it } from 'vitest';
import { buildPlant } from '@/test/builders/plant';
import type { PlantSnooze } from '@/types';
import { getWateringPauseHours, getWateringReport, getWateringReportsByPlantId } from './wateringReport';

const NOW = new Date('2026-12-21T12:00:00Z').getTime();
const hoursAgo = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();

const watered: PlantSnooze = { reason: 'watered', snoozedAt: hoursAgo(3), snoozedUntil: hoursAgo(-5) };
const readings = [{ value: 14, createdAt: hoursAgo(5) }];

describe('getWateringPauseHours', () => {
  it.each([
    [4 * 3600, 8],
    [24 * 3600, 48],
    [60, 1],
    [3 * 24 * 3600, 48],
    [null, 1],
  ])('pauses for two intervals of %s seconds: %s hours', (seconds, hours) => {
    expect(getWateringPauseHours(seconds)).toBe(hours);
  });
});

describe('getWateringReport', () => {
  const thirsty = { statuses: ['WATERING_NEEDED' as const], humidityPercent: 14 };

  it('waits while the last reading is older than the report', () => {
    const plant = buildPlant({ ...thirsty, lastMeasuredAt: hoursAgo(5) });

    expect(getWateringReport(plant, watered, readings, NOW)).toBe('waiting');
  });

  it('says that the sensor noticed nothing when the soil is as dry as before', () => {
    const plant = buildPlant({ ...thirsty, humidityPercent: 16, lastMeasuredAt: hoursAgo(1) });

    expect(getWateringReport(plant, watered, readings, NOW)).toBe('unnoticed');
  });

  it('says nothing when the soil got wetter but still needs more', () => {
    const plant = buildPlant({ ...thirsty, humidityPercent: 22, lastMeasuredAt: hoursAgo(1) });

    expect(getWateringReport(plant, watered, readings, NOW)).toBeNull();
  });

  it('corrects the earlier reading for the pot height before it compares', () => {
    // In a large pot, a measured 14% counts as 23%. So 25% now is no real rise, although it is 11 more than 14.
    const plant = buildPlant({ ...thirsty, potDepthClass: 'large', humidityPercent: 25, lastMeasuredAt: hoursAgo(1) });

    expect(getWateringReport(plant, watered, readings, NOW)).toBe('unnoticed');
  });

  it('treats a missing earlier reading as nothing noticed', () => {
    const plant = buildPlant({ ...thirsty, lastMeasuredAt: hoursAgo(1) });

    expect(getWateringReport(plant, watered, [], NOW)).toBe('unnoticed');
  });

  it.each([
    ['nothing was reported', { ...thirsty, lastMeasuredAt: hoursAgo(1) }, undefined],
    ['the reminder was paused for another reason', { ...thirsty, lastMeasuredAt: hoursAgo(1) }, { ...watered, reason: 'later' as const }],
    ['the plant no longer needs water', { statuses: ['HEALTHY' as const], lastMeasuredAt: hoursAgo(1) }, watered],
    ['the report is more than two days old', { ...thirsty, lastMeasuredAt: hoursAgo(1) }, { ...watered, snoozedAt: hoursAgo(49) }],
  ])('says nothing when %s', (_case, plant, snooze) => {
    expect(getWateringReport(buildPlant(plant), snooze, readings, NOW)).toBeNull();
  });
});

describe('getWateringReportsByPlantId', () => {
  it('holds only the plants that have a report', () => {
    const plants = [
      buildPlant({ id: 1, statuses: ['WATERING_NEEDED'], lastMeasuredAt: hoursAgo(5) }),
      buildPlant({ id: 2, statuses: ['WATERING_NEEDED'], humidityPercent: 14, lastMeasuredAt: hoursAgo(1) }),
      buildPlant({ id: 3, statuses: ['WATERING_NEEDED'], lastMeasuredAt: hoursAgo(1) }),
    ];
    const snoozes = new Map([[1, watered], [2, watered]]);

    expect(getWateringReportsByPlantId(plants, snoozes, new Map([[2, readings]]), NOW)).toEqual(
      new Map([[1, 'waiting'], [2, 'unnoticed']]),
    );
  });
});
