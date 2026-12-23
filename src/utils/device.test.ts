import { describe, it, expect } from 'vitest';
import { buildDevice, buildHumidityConfig } from '@/test/builders/device';
import { isDeviceCalibrated } from './device';

describe('isDeviceCalibrated', () => {
  it('returns true when calibrated_at is set', () => {
    expect(
      isDeviceCalibrated(
        buildDevice({
          humidityConfig: buildHumidityConfig({ calibrated_at: '2026-01-01T00:00:00Z' }),
        }),
      ),
    ).toBe(true);
  });

  it('returns false when calibrated_at is missing or null', () => {
    expect(
      isDeviceCalibrated(
        buildDevice({ humidityConfig: buildHumidityConfig({ calibrated_at: null }) }),
      ),
    ).toBe(false);
    expect(isDeviceCalibrated(buildDevice({ humidityConfig: null }))).toBe(false);
  });
});
