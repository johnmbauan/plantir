import { describe, expect, it } from 'vitest';
import { buildPlant } from '@/test/builders/plant';
import type { EnrichedPlant, MeasurementPoint, PlantSnooze } from '@/types';
import { buildPlantShelves, isTakenCareOf } from './plantShelves';

const NOW = new Date('2026-12-21T12:00:00Z').getTime();
const hoursAgo = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();

/** Builds four days of readings that end at a value, for soil that loses some points every day. */
function buildDrying(endValue: number, pointsPerDay: number): MeasurementPoint[] {
  return [4, 3, 2, 1, 0].map((day) => ({ value: endValue + day * pointsPerDay, createdAt: hoursAgo(day * 24) }));
}

/** Builds the shelves and keeps only the plant names, which is what most tests look at. */
function getNamesByShelf(
  plants: EnrichedPlant[],
  readings = new Map<number, MeasurementPoint[]>(),
  snoozes = new Map<number, PlantSnooze>(),
) {
  return buildPlantShelves(plants, readings, snoozes, NOW).map((shelf) => [
    shelf.name,
    shelf.plants.map(({ plant }) => plant.name),
  ]);
}

describe('buildPlantShelves', () => {
  it('puts each plant on its shelf, in order of urgency', () => {
    const plants = [
      buildPlant({ id: 1, name: 'No sensor', statuses: ['NO_SENSOR'], humidityPercent: null, threshold: null }),
      buildPlant({ id: 2, name: 'New', humidityPercent: 60, threshold: 20 }),
      buildPlant({ id: 3, name: 'Slow', humidityPercent: 60, threshold: 20 }),
      buildPlant({ id: 4, name: 'Fast', humidityPercent: 40, threshold: 20 }),
      buildPlant({ id: 5, name: 'Dry', statuses: ['WATERING_NEEDED'], humidityPercent: 10, threshold: 20 }),
    ];
    const readings = new Map([[3, buildDrying(60, 2)], [4, buildDrying(40, 5)]]);

    expect(getNamesByShelf(plants, readings)).toEqual([
      ['today', ['Dry']],
      ['thisWeek', ['Fast']],
      ['later', ['Slow']],
      ['fineForNow', ['New']],
      ['cantTell', ['No sensor']],
    ]);
  });

  it('does not trust a dry reading from a sensor that went silent', () => {
    const plants = [buildPlant({ name: 'Lemon', statuses: ['OFFLINE', 'WATERING_NEEDED'] })];

    expect(getNamesByShelf(plants)).toEqual([['cantTell', ['Lemon']]]);
  });

  it('puts the driest plant for its own alert level first', () => {
    const thirsty = { statuses: ['WATERING_NEEDED' as const] };
    const plants = [
      buildPlant({ id: 1, name: 'Just under', humidityPercent: 34, threshold: 35, ...thirsty }),
      buildPlant({ id: 2, name: 'B far under', humidityPercent: 14, threshold: 28, ...thirsty }),
      buildPlant({ id: 3, name: 'A far under', humidityPercent: 14, threshold: 28, ...thirsty }),
    ];

    expect(getNamesByShelf(plants)).toEqual([['today', ['A far under', 'B far under', 'Just under']]]);
  });

  it('puts plants with fewer days left first', () => {
    const plants = [
      buildPlant({ id: 1, name: 'Six days', humidityPercent: 50, threshold: 20 }),
      buildPlant({ id: 2, name: 'Two days', humidityPercent: 60, threshold: 50 }),
    ];
    const readings = new Map([[1, buildDrying(50, 5)], [2, buildDrying(60, 5)]]);

    expect(getNamesByShelf(plants, readings)).toEqual([['thisWeek', ['Two days', 'Six days']]]);
  });

  it('puts plants that were taken care of behind the others', () => {
    const thirsty = { statuses: ['WATERING_NEEDED' as const], threshold: 30, lastMeasuredAt: hoursAgo(4) };
    const plants = [
      buildPlant({ id: 1, name: 'Watered', humidityPercent: 5, ...thirsty }),
      buildPlant({ id: 2, name: 'Paused', humidityPercent: 10, ...thirsty }),
      buildPlant({ id: 3, name: 'Waiting for you', humidityPercent: 20, ...thirsty }),
    ];
    const snoozes = new Map<number, PlantSnooze>([
      [1, { reason: 'watered', snoozedAt: hoursAgo(1), snoozedUntil: hoursAgo(-7) }],
      [2, { reason: 'later', snoozedAt: hoursAgo(1), snoozedUntil: hoursAgo(-23) }],
    ]);

    const [today] = buildPlantShelves(plants, new Map(), snoozes, NOW);

    expect(today.plants.map(({ plant }) => plant.name)).toEqual(['Waiting for you', 'Watered', 'Paused']);
    expect(today.plants.map(isTakenCareOf)).toEqual([false, true, true]);
    expect(today.plants[1]).toMatchObject({ wateringReport: 'waiting', remindedAgainAt: null });
    expect(today.plants[2]).toMatchObject({ wateringReport: null, remindedAgainAt: hoursAgo(-23) });
  });

  it('leaves a plant in its place when it is taken care of after the data was loaded', () => {
    const thirsty = { statuses: ['WATERING_NEEDED' as const], threshold: 30, lastMeasuredAt: hoursAgo(4) };
    const plants = [
      buildPlant({ id: 1, name: 'Driest', humidityPercent: 5, ...thirsty }),
      buildPlant({ id: 2, name: 'Dry', humidityPercent: 20, ...thirsty }),
    ];
    const wateredNow: PlantSnooze = { reason: 'watered', snoozedAt: hoursAgo(-0.1), snoozedUntil: hoursAgo(-8) };

    const [today] = buildPlantShelves(plants, new Map(), new Map([[1, wateredNow]]), NOW);

    expect(today.plants.map(({ plant }) => plant.name)).toEqual(['Driest', 'Dry']);
    expect(today.plants[0].wateringReport).toBe('waiting');
  });

  it('ignores a pause that ended, and one for a plant that no longer needs water', () => {
    const ended: PlantSnooze = { reason: 'later', snoozedAt: hoursAgo(25), snoozedUntil: hoursAgo(1) };
    const running: PlantSnooze = { reason: 'later', snoozedAt: hoursAgo(1), snoozedUntil: hoursAgo(-23) };
    const plants = [buildPlant({ id: 1, statuses: ['WATERING_NEEDED'] }), buildPlant({ id: 2 })];

    const shelves = buildPlantShelves(plants, new Map(), new Map([[1, ended], [2, running]]), NOW);

    expect(shelves.flatMap((shelf) => shelf.plants).every((plant) => plant.remindedAgainAt === null)).toBe(true);
  });

  it('corrects the readings for the pot height, like the moisture on screen', () => {
    // In a large pot, 15% measured counts as 24%. Without the correction it would have no days left.
    const plant = buildPlant({ id: 1, humidityPercent: 24, threshold: 20, potDepthClass: 'large' });

    const [shelf] = buildPlantShelves([plant], new Map([[1, buildDrying(15, 2)]]), new Map(), NOW);

    expect(shelf.name).toBe('thisWeek');
    expect(shelf.plants[0].daysLeft).toBe(1);
  });

  it('has no shelves without plants', () => {
    expect(getNamesByShelf([])).toEqual([]);
  });
});
