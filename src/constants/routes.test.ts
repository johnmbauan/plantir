import { describe, expect, it } from 'vitest';
import { buildPlantEditPath, buildPlantPagePath } from './routes';

describe('buildPlantPagePath', () => {
  it('puts the plant under the Plants page', () => {
    expect(buildPlantPagePath(7)).toBe('/plants/7');
  });
});

describe('buildPlantEditPath', () => {
  it('puts the editing page under the plant page', () => {
    expect(buildPlantEditPath(7)).toBe('/plants/7/edit');
  });
});
