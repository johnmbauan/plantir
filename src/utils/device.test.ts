import { describe, it, expect } from 'vitest';
import { buildDevice, buildHumidityConfig } from '@/test/builders/device';
import { getCalibrationDueReason } from './device';

const calibratedOn = (calibratedAt: string | null) =>
  buildDevice({ humidityConfig: buildHumidityConfig({ calibratedAt }) });

describe('getCalibrationDueReason', () => {
  it('returns "never" when the sensor has no calibration date', () => {
    const now = Date.parse('2026-12-23T12:00:00Z');

    expect(getCalibrationDueReason(calibratedOn(null), now)).toBe('never');
    expect(getCalibrationDueReason(buildDevice({ humidityConfig: null }), now)).toBe('never');
  });

  it('returns null while the calibration is less than a year old', () => {
    const device = calibratedOn('2026-01-01T09:00:00Z');

    expect(getCalibrationDueReason(device, Date.parse('2026-12-23T12:00:00Z'))).toBeNull();
    expect(getCalibrationDueReason(device, Date.parse('2027-01-01T08:59:59Z'))).toBeNull();
  });

  it('returns "expired" from one full year after the calibration', () => {
    const device = calibratedOn('2026-01-01T09:00:00Z');

    expect(getCalibrationDueReason(device, Date.parse('2027-01-01T09:00:00Z'))).toBe('expired');
    expect(getCalibrationDueReason(device, Date.parse('2028-06-01T00:00:00Z'))).toBe('expired');
  });

  it('counts a calendar year, so a leap year adds a day', () => {
    const device = calibratedOn('2027-03-01T00:00:00Z');

    expect(getCalibrationDueReason(device, Date.parse('2028-02-29T23:59:59Z'))).toBeNull();
    expect(getCalibrationDueReason(device, Date.parse('2028-03-01T00:00:00Z'))).toBe('expired');
  });
});
