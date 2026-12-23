import { describe, it, expect } from 'vitest';
import { buildPlant, buildSpeciesSummary } from '@/test/builders/plant';
import type { PlantSpeciesSummary } from '@/types';
import { getPlantThumbnailUrl, getSpeciesName } from '@/utils/plantDisplay';

/** Builds a species with a photo from the catalogue. */
function buildSpecies(overrides: Partial<PlantSpeciesSummary> = {}): PlantSpeciesSummary {
  return buildSpeciesSummary({
    source: 'perenual',
    sourceSpeciesId: '42',
    displayName: 'Swiss cheese plant',
    imageUrl: 'https://cdn/species.jpg',
    ...overrides,
  });
}

describe('getSpeciesName', () => {
  it('returns null when species is missing', () => {
    expect(getSpeciesName(buildPlant({ species: undefined }))).toBeNull();
  });

  it('prefers displayName, then scientificName, then sourceSpeciesId', () => {
    expect(getSpeciesName(buildPlant({ species: buildSpecies() }))).toBe('Swiss cheese plant');
    expect(
      getSpeciesName(
        buildPlant({
          species: buildSpecies({ displayName: null, scientificName: 'Ficus lyrata' }),
        }),
      ),
    ).toBe('Ficus lyrata');
    expect(
      getSpeciesName(
        buildPlant({
          species: buildSpecies({
            displayName: null,
            scientificName: null,
            sourceSpeciesId: 'source-9',
          }),
        }),
      ),
    ).toBe('source-9');
  });
});

describe('getPlantThumbnailUrl', () => {
  it('prefers a plant Storage thumbnail over species image', () => {
    expect(
      getPlantThumbnailUrl(
        buildPlant({
          image_url:
            'https://x.supabase.co/storage/v1/object/public/plant-images/user/abc.jpg',
          species: buildSpecies({ imageUrl: 'https://cdn/species.jpg' }),
        }),
      ),
    ).toBe('https://x.supabase.co/storage/v1/object/public/plant-images/user/abc_thumb.jpg');
  });

  it('leaves non-storage plant URLs unchanged', () => {
    expect(
      getPlantThumbnailUrl(
        buildPlant({
          image_url: 'https://cdn/plant.jpg',
          species: buildSpecies({ imageUrl: 'https://cdn/species.jpg' }),
        }),
      ),
    ).toBe('https://cdn/plant.jpg');
  });

  it('falls back to species image, then null', () => {
    expect(
      getPlantThumbnailUrl(
        buildPlant({
          image_url: null,
          species: buildSpecies({ imageUrl: 'https://cdn/species.jpg' }),
        }),
      ),
    ).toBe('https://cdn/species.jpg');
    expect(getPlantThumbnailUrl(buildPlant({ image_url: null, species: null }))).toBeNull();
  });
});
