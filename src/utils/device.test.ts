import { describe, it, expect } from 'vitest';
import { buildDevice, buildHumidityConfig } from '@/test/builders/device';
import { isDeviceCalibrated } from './device';

describe('isDeviceCalibrated', () => {
  it('returns true when the sensor has a calibration date', () => {
    expect(
      isDeviceCalibrated(
        buildDevice({
          humidityConfig: buildHumidityConfig({ calibratedAt: '2026-01-01T00:00:00Z' }),
        }),
      ),
    ).toBe(true);
  });

  it('returns false when the sensor has no calibration date', () => {
    expect(
      isDeviceCalibrated(
        buildDevice({ humidityConfig: buildHumidityConfig({ calibratedAt: null }) }),
      ),
    ).toBe(false);
    expect(isDeviceCalibrated(buildDevice({ humidityConfig: null }))).toBe(false);
  });
});
