import { describe, it, expect } from 'vitest';
import { getMoistureBarColor, getPlantCountsByStatus, isPlantStatus, WATERING_COLOR } from './plantStatus';
import type { PlantStatus } from '@/types';

describe('getMoistureBarColor', () => {
  it.each<[string, PlantStatus[], string]>([
    ['green for a healthy plant', ['HEALTHY'], 'var(--green-500)'],
    ['the watering colour for a plant that needs water', ['WATERING_NEEDED'], WATERING_COLOR],
    ['grey for an offline plant', ['OFFLINE'], 'var(--stone-500)'],
    ['grey for a plant without a sensor', ['NO_SENSOR'], 'var(--stone-500)'],
  ])('returns %s', (_description, statuses, expectedColor) => {
    expect(getMoistureBarColor(statuses)).toBe(expectedColor);
  });

  it('stays grey when the plant is offline and its last reading was dry', () => {
    expect(getMoistureBarColor(['OFFLINE', 'WATERING_NEEDED'])).toBe('var(--stone-500)');
  });

  it('ignores the battery status when the plant is healthy', () => {
    expect(getMoistureBarColor(['HEALTHY', 'RECHARGE_NEEDED'])).toBe('var(--green-500)');
  });

  it('falls back to the healthy colour when there are no statuses', () => {
    expect(getMoistureBarColor([])).toBe('var(--green-500)');
  });
});

describe('isPlantStatus', () => {
  it('accepts every plant status', () => {
    for (const status of ['HEALTHY', 'WATERING_NEEDED', 'OFFLINE', 'RECHARGE_NEEDED', 'NO_SENSOR']) {
      expect(isPlantStatus(status)).toBe(true);
    }
  });

  it.each([null, '', 'offline', 'toString'])('rejects %s', (text) => {
    expect(isPlantStatus(text)).toBe(false);
  });
});

describe('getPlantCountsByStatus', () => {
  it('counts each plant once for each of its statuses', () => {
    const counts = getPlantCountsByStatus([
      { statuses: ['HEALTHY'] },
      { statuses: ['WATERING_NEEDED', 'RECHARGE_NEEDED'] },
      { statuses: ['WATERING_NEEDED'] },
    ]);

    expect(counts).toEqual({ HEALTHY: 1, WATERING_NEEDED: 2, OFFLINE: 0, RECHARGE_NEEDED: 1, NO_SENSOR: 0 });
  });
});
