import { describe, it, expect } from 'vitest';
import {
  batteryMantineColor,
  getBatteryTextColor,
  humidityMantineColor,
} from './readingColors';

describe('batteryMantineColor', () => {
  it.each([
    [null, 'dimmed'],
    [80, 'green'],
    [30, 'green'],
    [29, 'orange'],
    [15, 'orange'],
    [14, 'red'],
    [10, 'red'],
  ] as const)('returns %s for %s%% battery', (pct: number | null, expected: string) => {
    expect(batteryMantineColor(pct)).toBe(expected);
  });
});

describe('getBatteryTextColor', () => {
  it.each([
    [8, 'var(--danger-700)'],
    [14, 'var(--danger-700)'],
    [15, 'var(--terracotta-700)'],
    [29, 'var(--terracotta-700)'],
    [30, 'var(--ink-quiet)'],
    [100, 'var(--ink-quiet)'],
  ])('colours %i%% with %s', (percent, expectedColor) => {
    expect(getBatteryTextColor(percent)).toBe(expectedColor);
  });
});

describe('humidityMantineColor', () => {
  it.each([
    [null, 'dimmed'],
    [60, 'green'],
    [50, 'green'],
    [30, 'yellow'],
    [10, 'red'],
  ] as const)('returns %s for %s%% humidity', (pct: number | null, expected: string) => {
    expect(humidityMantineColor(pct)).toBe(expected);
  });
});
