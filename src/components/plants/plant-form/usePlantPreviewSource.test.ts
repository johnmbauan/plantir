import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { usePlantPreviewSource } from './usePlantPreviewSource';

describe('usePlantPreviewSource', () => {
  beforeEach(() => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:picked-photo');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the species photo when the person chose it and the species has one', () => {
    const { result } = renderHook(() =>
      usePlantPreviewSource({
        existingImageUrl: 'https://cdn/plant.jpg',
        imageFile: new File(['a'], 'photo.png'),
        useSpeciesImage: true,
        speciesImageUrl: 'https://cdn/species.jpg',
      }),
    );

    expect(result.current).toBe('https://cdn/species.jpg');
  });

  it('shows the picked photo before the saved one', () => {
    const { result } = renderHook(() =>
      usePlantPreviewSource({
        existingImageUrl: 'https://cdn/plant.jpg',
        imageFile: new File(['a'], 'photo.png'),
        useSpeciesImage: true,
        speciesImageUrl: null,
      }),
    );

    expect(result.current).toBe('blob:picked-photo');
  });

  it('shows the saved photo when no photo was picked', () => {
    const { result } = renderHook(() =>
      usePlantPreviewSource({ existingImageUrl: 'https://cdn/plant.jpg', imageFile: null, useSpeciesImage: false }),
    );

    expect(result.current).toBe('https://cdn/plant.jpg');
  });
});
