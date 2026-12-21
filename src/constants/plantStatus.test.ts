import { describe, it, expect } from 'vitest';
import { getMoistureBarColor, WATERING_COLOR } from './plantStatus';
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
