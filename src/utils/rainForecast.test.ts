import { describe, expect, it } from 'vitest';
import type { WeatherForecast } from '@/services/weatherService';
import { getRainDay } from './rainForecast';

const NOW = new Date(2026, 11, 31, 9);
const DRY = 0;
const RAIN = 61;

function buildForecast(today: number, tomorrow: number, dayAfter = DRY): WeatherForecast {
  return [
    { date: '2026-12-31', maxTemp: 9, minTemp: 2, weatherCode: today },
    { date: '2027-01-01', maxTemp: 9, minTemp: 2, weatherCode: tomorrow },
    { date: '2027-01-02', maxTemp: 9, minTemp: 2, weatherCode: dayAfter },
  ];
}

describe('getRainDay', () => {
  it('finds rain today and tomorrow, today first', () => {
    expect(getRainDay(buildForecast(RAIN, RAIN), NOW)).toBe('today');
    expect(getRainDay(buildForecast(DRY, RAIN), NOW)).toBe('tomorrow');
  });

  it('ignores rain that comes later', () => {
    expect(getRainDay(buildForecast(DRY, DRY, RAIN), NOW)).toBeNull();
  });

  it('goes by the date, so a forecast from yesterday is still read correctly', () => {
    const nextDay = new Date(2027, 0, 1, 0, 5);

    expect(getRainDay(buildForecast(RAIN, DRY), nextDay)).toBeNull();
    expect(getRainDay(buildForecast(DRY, RAIN), nextDay)).toBe('today');
  });

  it.each([51, 57, 65, 67, 80, 82, 95, 96, 99])('counts weather code %s as rain', (code) => {
    expect(getRainDay(buildForecast(code, DRY), NOW)).toBe('today');
  });

  it.each([0, 3, 45, 71, 77, 85, 86])('does not count weather code %s as rain', (code) => {
    expect(getRainDay(buildForecast(code, DRY), NOW)).toBeNull();
  });

  it('gives nothing without a forecast', () => {
    expect(getRainDay(null, NOW)).toBeNull();
  });
});
