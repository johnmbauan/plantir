import { describe, expect, it } from 'vitest';
import { buildPlantPagePath } from './routes';

describe('buildPlantPagePath', () => {
  it('puts the plant under the Plants page', () => {
    expect(buildPlantPagePath(7)).toBe('/plants/7');
  });
});
