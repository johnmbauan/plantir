import { describe, expect, it } from 'vitest';
import type { MeasurementPoint } from '@/types';
import { estimateDaysLeft } from './wateringEstimate';

const NOW = new Date('2026-12-21T12:00:00Z').getTime();
const HOUR = 3_600_000;

/** Builds one reading every 12 hours, the last of them now. */
function buildReadings(values: number[], now = NOW): MeasurementPoint[] {
  return values.map((value, index) => ({
    value,
    createdAt: new Date(now - (values.length - 1 - index) * 12 * HOUR).toISOString(),
  }));
}

describe('estimateDaysLeft', () => {
  it('projects the drying speed down to the alert level', () => {
    // It loses 2 points every 12 hours, so 4 a day. From 40 to 20 takes 5 days.
    expect(estimateDaysLeft(buildReadings([54, 52, 50, 48, 46, 44, 42, 40]), 20, NOW)).toBeCloseTo(5);
  });

  it('takes off the time that passed since the last reading', () => {
    const readings = buildReadings([54, 52, 50, 48, 46, 44, 42, 40], NOW - 24 * HOUR);

    expect(estimateDaysLeft(readings, 20, NOW)).toBeCloseTo(4);
  });

  it('only looks at the readings since the last watering', () => {
    // Before the watering it lost 10 points a day. Since then it loses 2 a day.
    const readings = buildReadings([45, 40, 35, 30, 25, 20, 15, 60, 59, 58, 57, 56, 55, 54]);

    expect(estimateDaysLeft(readings, 20, NOW)).toBeCloseTo(17);
  });

  it('uses the drying speed from before the watering while the new one is too short', () => {
    const readings = buildReadings([54, 52, 50, 48, 46, 44, 42, 40, 70, 68]);

    expect(estimateDaysLeft(readings, 20, NOW)).toBeCloseTo(12);
  });

  it('never goes below zero', () => {
    expect(estimateDaysLeft(buildReadings([54, 50, 46, 42, 38, 34, 30, 26]), 30, NOW)).toBe(0);
  });

  it.each([
    ['there are no readings', []],
    ['the readings cover less than three days', [50, 48, 46, 44, 42]],
    ['the soil is not drying', [50, 50, 51, 50, 50, 49, 50, 50]],
  ])('gives no estimate when %s', (_case, values) => {
    expect(estimateDaysLeft(buildReadings(values), 20, NOW)).toBeNull();
  });
});
