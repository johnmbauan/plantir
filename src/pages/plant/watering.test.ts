import { describe, it, expect } from 'vitest';
import { findWateringTimes, getAverageDaysBetweenWaterings, WATERING_HUMIDITY_INCREASE } from './watering';
import type { MeasurementPoint } from '@/types';

function point(value: number, createdAt: string): MeasurementPoint {
  return { value, createdAt };
}

describe('WATERING_HUMIDITY_INCREASE', () => {
  it('is 30 percentage points', () => {
    expect(WATERING_HUMIDITY_INCREASE).toBe(30);
  });
});

describe('findWateringTimes', () => {
  it('finds no watering for an empty series', () => {
    expect(findWateringTimes([])).toEqual([]);
  });

  it('finds no watering for a single reading', () => {
    expect(findWateringTimes([point(40, '2026-07-01T10:00:00Z')])).toEqual([]);
  });

  it('finds no watering when humidity never rises by the threshold', () => {
    expect(
      findWateringTimes([
        point(20, '2026-07-01T10:00:00Z'),
        point(35, '2026-07-01T18:00:00Z'),
        point(49, '2026-07-02T10:00:00Z'),
      ]),
    ).toEqual([]);
  });

  it('finds no watering when humidity only decreases', () => {
    expect(
      findWateringTimes([
        point(70, '2026-07-01T10:00:00Z'),
        point(50, '2026-07-02T10:00:00Z'),
        point(20, '2026-07-03T10:00:00Z'),
      ]),
    ).toEqual([]);
  });

  it('detects a rise of exactly the threshold', () => {
    expect(
      findWateringTimes([
        point(20, '2026-07-01T10:00:00Z'),
        point(50, '2026-07-01T18:00:00Z'),
      ]),
    ).toEqual(['2026-07-01T18:00:00Z']);
  });

  it('detects a rise above the threshold', () => {
    expect(
      findWateringTimes([
        point(15, '2026-07-01T10:00:00Z'),
        point(55, '2026-07-01T18:00:00Z'),
      ]),
    ).toEqual(['2026-07-01T18:00:00Z']);
  });

  it('lists every watering, oldest first', () => {
    expect(
      findWateringTimes([
        point(10, '2026-07-01T10:00:00Z'),
        point(50, '2026-07-01T18:00:00Z'),
        point(25, '2026-07-05T10:00:00Z'),
        point(60, '2026-07-05T18:00:00Z'),
      ]),
    ).toEqual(['2026-07-01T18:00:00Z', '2026-07-05T18:00:00Z']);
  });

  it('ignores rises below the threshold between watering events', () => {
    expect(
      findWateringTimes([
        point(20, '2026-07-01T10:00:00Z'),
        point(55, '2026-07-01T18:00:00Z'),
        point(40, '2026-07-02T10:00:00Z'),
        point(55, '2026-07-02T18:00:00Z'),
      ]),
    ).toEqual(['2026-07-01T18:00:00Z']);
  });
});

describe('getAverageDaysBetweenWaterings', () => {
  it('needs at least two waterings', () => {
    expect(getAverageDaysBetweenWaterings([])).toBeNull();
    expect(getAverageDaysBetweenWaterings(['2026-07-01T10:00:00Z'])).toBeNull();
  });

  it('averages the gaps between waterings', () => {
    expect(
      getAverageDaysBetweenWaterings(['2026-07-01T10:00:00Z', '2026-07-05T10:00:00Z', '2026-07-11T10:00:00Z']),
    ).toBe(5);
  });
});
