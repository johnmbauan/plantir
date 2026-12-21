import { describe, expect, it } from 'vitest';
import { buildPlant } from '@/test/builders/plant';
import type { PlantSpeciesSummary } from '@/types';
import { FOLIAGE_SHAPES, getFoliageShapeForSpecies, getPlantFoliageShape, isFoliageShape } from './foliage';

describe('isFoliageShape', () => {
  it('accepts the six drawings and nothing else', () => {
    expect(FOLIAGE_SHAPES).toHaveLength(6);
    expect(FOLIAGE_SHAPES.every(isFoliageShape)).toBe(true);
    expect([null, undefined, '', 'tree'].some(isFoliageShape)).toBe(false);
  });
});

describe('getFoliageShapeForSpecies', () => {
  it.each([
    ['Ocimum basilicum', 'bushy'],
    ['ficus lyrata', 'tall'],
    ['Epipremnum aureum', 'trailing'],
    ['  Opuntia microdasys ', 'cactus'],
    ['Phalaenopsis', 'flower'],
  ])('draws %s as %s', (scientificName, shape) => {
    expect(getFoliageShapeForSpecies(scientificName)).toBe(shape);
  });

  it.each(['Monstera deliciosa', '', null, undefined])('uses broad leaves for %s', (scientificName) => {
    expect(getFoliageShapeForSpecies(scientificName)).toBe('broad');
  });
});

describe('getPlantFoliageShape', () => {
  const species = { scientificName: 'Ficus lyrata' } as PlantSpeciesSummary;

  it('prefers the drawing the person picked', () => {
    expect(getPlantFoliageShape(buildPlant({ foliageShape: 'cactus', species }))).toBe('cactus');
  });

  it('falls back to the species, and then to broad leaves', () => {
    expect(getPlantFoliageShape(buildPlant({ species }))).toBe('tall');
    expect(getPlantFoliageShape(buildPlant())).toBe('broad');
  });
});
