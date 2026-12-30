import { describe, it, expect } from 'vitest';
import {
  getReadingOffset,
  getTargetZonePercents,
  getWaterGaugePercent,
  isValidDryReading,
  isValidWetReading,
} from './calibrationValidation';

describe('isValidDryReading', () => {
  it('accepts values from 2000 to 3000', () => {
    expect(isValidDryReading(2650)).toBe(true);
    expect(isValidDryReading(2000)).toBe(true);
    expect(isValidDryReading(3000)).toBe(true);
  });

  it('accepts a dry probe that reads lower than most in open air', () => {
    expect(isValidDryReading(2169)).toBe(true);
  });

  it('rejects values outside 2000 to 3000', () => {
    expect(isValidDryReading(1999)).toBe(false);
    expect(isValidDryReading(3001)).toBe(false);
    expect(isValidDryReading(512)).toBe(false);
  });
});

describe('isValidWetReading', () => {
  it('accepts values from 600 to 1300', () => {
    expect(isValidWetReading(950)).toBe(true);
    expect(isValidWetReading(600)).toBe(true);
    expect(isValidWetReading(1300)).toBe(true);
  });

  it('rejects values outside 600 to 1300', () => {
    expect(isValidWetReading(599)).toBe(false);
    expect(isValidWetReading(1301)).toBe(false);
    expect(isValidWetReading(320)).toBe(false);
  });
});

describe('getReadingOffset', () => {
  it('calls a reading above the accepted range too dry', () => {
    expect(getReadingOffset('wet', 1301)).toBe('tooDry');
    expect(getReadingOffset('dry', 3001)).toBe('tooDry');
  });

  it('calls a reading below the accepted range too wet', () => {
    expect(getReadingOffset('wet', 599)).toBe('tooWet');
    expect(getReadingOffset('dry', 512)).toBe('tooWet');
  });

  it('calls a reading inside the accepted range in range', () => {
    expect(getReadingOffset('wet', 950)).toBe('inRange');
    expect(getReadingOffset('dry', 2000)).toBe('inRange');
  });
});

describe('getWaterGaugePercent', () => {
  it('puts the driest accepted reading at the air end and the wettest at the water end', () => {
    expect(getWaterGaugePercent(3000)).toBe(0);
    expect(getWaterGaugePercent(600)).toBe(100);
    expect(getWaterGaugePercent(1800)).toBe(50);
  });

  it('keeps readings beyond either end on the gauge', () => {
    expect(getWaterGaugePercent(4095)).toBe(0);
    expect(getWaterGaugePercent(100)).toBe(100);
  });
});

describe('getTargetZonePercents', () => {
  it('places the dry zone at the air end', () => {
    const zone = getTargetZonePercents('dry');
    expect(zone.start).toBe(0);
    expect(zone.end).toBeCloseTo(41.67, 1);
  });

  it('places the wet zone at the water end', () => {
    const zone = getTargetZonePercents('wet');
    expect(zone.start).toBeCloseTo(70.83, 1);
    expect(zone.end).toBe(100);
  });
});
