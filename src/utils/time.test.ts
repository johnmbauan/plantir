import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  formatDuration,
  formatTimeAgo,
  formatInterval,
  isIntervalPreset,
  intervalPresetSelectValue,
  INTERVAL_PRESET_SECONDS,
  getIntervalPresetOptions,
} from './time';

type TFunc = (key: string, opts?: Record<string, unknown>) => string;

const mockT: TFunc = (key, opts) => {
  const count = opts?.count as number | undefined;
  const minutes = opts?.minutes as number | undefined;
  const seconds = opts?.seconds as number | undefined;
  const hours = opts?.hours as number | undefined;
  switch (key) {
    case 'time.justNow': return 'just now';
    case 'time.minutesAgo': return `${count}m ago`;
    case 'time.hoursAgo': return `${count}h ago`;
    case 'time.daysAgo': return `${count}d ago`;
    case 'time.seconds': return `${count}s`;
    case 'time.minutes': return `${count}min`;
    case 'time.minutesAndSeconds': return `${minutes}min ${seconds}s`;
    case 'time.hours': return `${count}h`;
    case 'time.hoursAndMinutes': return `${hours}h ${minutes}min`;
    case 'time.customInterval': return 'Custom…';
    default: return key;
  }
};

describe('formatDuration', () => {
  const MINUTE = 60_000;
  const HOUR = 60 * MINUTE;
  const t: TFunc = (key, opts) => `${opts?.count} ${key.replace('time.whole', '').toLowerCase()}`;

  it.each([
    [0, '1 minutes'],
    [59 * MINUTE, '59 minutes'],
    [HOUR, '1 hours'],
    [23.4 * HOUR, '23 hours'],
    [23.9 * HOUR, '1 days'],
    [36 * HOUR, '2 days'],
    [30 * 24 * HOUR, '30 days'],
  ])('writes %s ms as %s', (milliseconds, text) => {
    expect(formatDuration(milliseconds, t)).toBe(text);
  });
});

describe('formatTimeAgo', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-06T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns null for null input', () => {
    expect(formatTimeAgo(null, mockT)).toBeNull();
  });

  it.each([
    ['just now', 30_000],
    ['5m ago', 5 * 60_000],
    ['3h ago', 3 * 60 * 60_000],
    ['2d ago', 2 * 24 * 60 * 60_000],
  ])('returns %s for the right age', (expected, offsetMs) => {
    const iso = new Date(Date.now() - offsetMs).toISOString();
    expect(formatTimeAgo(iso, mockT)).toBe(expected);
  });
});

describe('formatInterval', () => {
  it.each([
    [30, '30s'],
    [90, '1min 30s'],
    [120, '2min'],
    [3660, '1h 1min'],
    [7200, '2h'],
  ])('formats %i seconds as %s', (seconds, expected) => {
    expect(formatInterval(seconds, mockT)).toBe(expected);
  });
});

describe('interval presets', () => {
  it('includes all preset seconds in options', () => {
    const options = getIntervalPresetOptions(mockT);
    for (const seconds of INTERVAL_PRESET_SECONDS) {
      expect(options.some((o) => o.value === String(seconds))).toBe(true);
    }
    expect(options[options.length - 1]?.value).toBe('custom');
  });

  it('detects preset values', () => {
    expect(isIntervalPreset(3600)).toBe(true);
    expect(isIntervalPreset(9999)).toBe(false);
  });

  it('maps preset to select value', () => {
    expect(intervalPresetSelectValue(3600)).toBe('3600');
    expect(intervalPresetSelectValue(9999)).toBe('custom');
  });
});
