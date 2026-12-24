import type { Device, HumidityConfig } from '@/types';
import { DEFAULT_HUMIDITY_CONFIG } from '@domain/deviceDefaults';

// The tests start with every sensor calibrated, so none of them is a year old whatever day the tests run.
// The time is taken once, so two sensors built in the same test are equal.
const CALIBRATED_WHEN_TESTS_START = new Date().toISOString();

export function buildHumidityConfig(overrides: Partial<HumidityConfig> = {}): HumidityConfig {
  return {
    id: 1,
    deviceId: 1,
    minHumidityThreshold: DEFAULT_HUMIDITY_CONFIG.minHumidityThreshold,
    airValue: DEFAULT_HUMIDITY_CONFIG.airValue,
    waterValue: DEFAULT_HUMIDITY_CONFIG.waterValue,
    sleepDurationSeconds: DEFAULT_HUMIDITY_CONFIG.sleepDurationSeconds,
    calibrationModeStartedAt: null,
    calibratedAt: CALIBRATED_WHEN_TESTS_START,
    ...overrides,
  };
}

export function buildDevice(overrides: Partial<Device> = {}): Device {
  return {
    id: 1,
    serialNumber: 'SN-001',
    plantId: 10,
    plantName: 'Monstera',
    type: 'humidity',
    humidityConfig: buildHumidityConfig(),
    ...overrides,
  };
}
