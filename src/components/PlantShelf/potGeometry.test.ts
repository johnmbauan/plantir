import { describe, expect, it } from 'vitest';
import { getMoistureY, getPotGeometry, getSoilHalfWidth } from './potGeometry';

describe('getPotGeometry', () => {
  it('draws a medium pot when the height is unknown', () => {
    expect(getPotGeometry(null, 'broad')).toEqual(getPotGeometry('medium', 'broad'));
  });

  it('draws higher pots, and larger plants in them, for greater heights', () => {
    const pots = (['compact', 'small', 'medium', 'large', 'deep'] as const).map((size) => getPotGeometry(size, 'tall'));

    const heights = pots.map((pot) => pot.potHeight);
    const scales = pots.map((pot) => pot.foliageScale);
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
    expect(scales).toEqual([...scales].sort((a, b) => a - b));
  });

  it('leaves more room above the pot for a taller plant', () => {
    expect(getPotGeometry('medium', 'tall').height).toBeGreaterThan(getPotGeometry('medium', 'cactus').height);
  });

  it('gives plants in the ground straight sides', () => {
    const ground = getPotGeometry('in_ground', 'bushy');

    expect(ground.baseHalfWidth).toBe(ground.rimHalfWidth);
  });
});

describe('getSoilHalfWidth', () => {
  it('gets narrower towards the bottom of a pot', () => {
    const pot = getPotGeometry('medium', 'broad');

    expect(getSoilHalfWidth(pot, pot.soilBottom)).toBeLessThan(getSoilHalfWidth(pot, pot.soilTop));
  });

  it('stays the same in the ground', () => {
    const ground = getPotGeometry('in_ground', 'broad');

    expect(getSoilHalfWidth(ground, ground.soilBottom)).toBe(ground.rimHalfWidth);
  });
});

describe('getMoistureY', () => {
  const pot = getPotGeometry('medium', 'broad');

  it('goes from the bottom of the soil to the top', () => {
    expect(getMoistureY(pot, 0)).toBe(pot.soilBottom);
    expect(getMoistureY(pot, 50)).toBe((pot.soilTop + pot.soilBottom) / 2);
    expect(getMoistureY(pot, 100)).toBe(pot.soilTop);
  });

  it('stays inside the pot for impossible values', () => {
    expect(getMoistureY(pot, -5)).toBe(pot.soilBottom);
    expect(getMoistureY(pot, 130)).toBe(pot.soilTop);
  });
});
