import { describe, it, expect } from 'vitest';
import i18n from '@/i18n';
import { PLANT_STATUS_DISPLAY } from './plantStatusDisplay';

describe('PLANT_STATUS_DISPLAY', () => {
  it('names every status in the chips and in the filter', () => {
    for (const display of Object.values(PLANT_STATUS_DISPLAY)) {
      expect(i18n.exists(display.labelKey)).toBe(true);
      expect(i18n.exists(display.filterLabelKey)).toBe(true);
    }
  });

  it('shows a plant without a sensor like an offline one', () => {
    expect(PLANT_STATUS_DISPLAY.NO_SENSOR.chipVariant).toBe('offline');
  });
});
