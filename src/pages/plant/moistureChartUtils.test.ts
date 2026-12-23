import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  findNearestPointIndex,
  formatAxisDate,
  formatHoverDate,
  getChartLeftPercent,
  getChartTopPercent,
  getDateTicks,
  getPointsInSpan,
  getRangeTimeSpan,
} from './moistureChartUtils';

const NOW = Date.parse('2026-07-15T00:00:00Z');
const span = getRangeTimeSpan('14d', NOW);

describe('getRangeTimeSpan', () => {
  it('ends now and starts as many days back as the range', () => {
    expect(span).toEqual({ start: Date.parse('2026-07-01T00:00:00Z'), end: NOW });
    expect(getRangeTimeSpan('90d', NOW).start).toBe(Date.parse('2026-04-16T00:00:00Z'));
  });
});

describe('getPointsInSpan', () => {
  it('keeps only what falls inside the span', () => {
    const points = [
      { value: 1, createdAt: '2026-06-30T23:00:00Z' },
      { value: 2, createdAt: '2026-07-01T00:00:00Z' },
      { value: 3, createdAt: '2026-07-14T12:00:00Z' },
    ];
    expect(getPointsInSpan(points, span).map((point) => point.value)).toEqual([2, 3]);
  });
});

describe('getChartLeftPercent', () => {
  it('places a moment across the span, and keeps it inside the chart', () => {
    expect(getChartLeftPercent('2026-07-01T00:00:00Z', span)).toBe(0);
    expect(getChartLeftPercent('2026-07-08T00:00:00Z', span)).toBe(50);
    expect(getChartLeftPercent('2026-06-01T00:00:00Z', span)).toBe(0);
    expect(getChartLeftPercent('2026-08-01T00:00:00Z', span)).toBe(100);
  });
});

describe('getChartTopPercent', () => {
  it('puts full moisture at the top and none at the bottom, on a fixed scale', () => {
    expect(getChartTopPercent(100)).toBe(0);
    expect(getChartTopPercent(28)).toBe(72);
    expect(getChartTopPercent(0)).toBe(100);
    expect(getChartTopPercent(130)).toBe(0);
    expect(getChartTopPercent(-5)).toBe(100);
  });
});

describe('getDateTicks', () => {
  it('spaces the dates evenly from the start to the end', () => {
    expect(getDateTicks({ start: 0, end: 100 }, 5)).toEqual([0, 25, 50, 75, 100]);
  });
});

describe('findNearestPointIndex', () => {
  it('finds the reading closest in time to a place across the chart', () => {
    const points = [
      { value: 1, createdAt: '2026-07-02T00:00:00Z' },
      { value: 2, createdAt: '2026-07-08T00:00:00Z' },
      { value: 3, createdAt: '2026-07-13T00:00:00Z' },
    ];
    expect(findNearestPointIndex(points, span, 0)).toBe(0);
    expect(findNearestPointIndex(points, span, 0.55)).toBe(1);
    expect(findNearestPointIndex(points, span, 1)).toBe(2);
  });
});

describe('formatAxisDate', () => {
  it('formats a moment as day and month', () => {
    const iso = '2026-07-06T12:00:00Z';
    expect(formatAxisDate(iso)).toBe(new Date(iso).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' }));
    expect(formatAxisDate(iso, 'it')).toBe(new Date(iso).toLocaleDateString('it-IT', { month: 'short', day: 'numeric' }));
  });
});

describe('formatHoverDate', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('formats a reading time with day, month, and 24-hour time', () => {
    vi.stubEnv('TZ', 'UTC');
    expect(formatHoverDate('2026-07-06T12:00:00Z')).toBe('6 Jul, 12:00');
  });
});
