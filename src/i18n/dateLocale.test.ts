import { describe, expect, it } from 'vitest';
import { formatDateAndTime, formatDayMonth, getDateLocale, getTimeLocale } from './dateLocale';

const moment = '2026-12-23T15:45:12Z';
const inUtc = { timeZone: 'UTC' };

describe('dateLocale', () => {
  it('writes dates day first in both languages', () => {
    expect(getDateLocale('it')).toBe('it-IT');
    expect(getDateLocale('en')).toBe('en-GB');
  });

  it('keeps the 12-hour clock for English times', () => {
    expect(getTimeLocale('it')).toBe('it-IT');
    expect(getTimeLocale('en')).toBe('en-US');
  });

  it('formats the day and month', () => {
    expect(formatDayMonth(moment, 'en', inUtc)).toBe('23 Dec');
    expect(formatDayMonth(moment, 'it', inUtc)).toBe('23 dic');
    expect(formatDayMonth(moment, 'en', { month: 'long', ...inUtc })).toBe('23 December');
  });

  it('formats a date and a time of day', () => {
    const dateOptions = { day: 'numeric', month: 'short', ...inUtc } as const;
    const timeOptions = { hour: '2-digit', minute: '2-digit', ...inUtc } as const;

    expect(formatDateAndTime(moment, 'en', dateOptions, timeOptions)).toBe('23 Dec, 03:45 PM');
    expect(formatDateAndTime(moment, 'it', dateOptions, timeOptions)).toBe('23 dic, 15:45');
  });
});
