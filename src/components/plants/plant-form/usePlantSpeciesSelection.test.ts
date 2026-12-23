import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { buildPlant, buildSpeciesSummary } from '@/test/builders/plant';
import type { PlantSpecies } from '@/types';
import { usePlantSpeciesSelection } from './usePlantSpeciesSelection';

const searchPlantSpecies = vi.fn();
const fetchPlantSpeciesDetail = vi.fn();

vi.mock('@/services/plantSpeciesService', () => ({
  searchPlantSpecies: (...args: unknown[]) => searchPlantSpecies(...args),
  fetchPlantSpeciesDetail: (...args: unknown[]) => fetchPlantSpeciesDetail(...args),
}));

const monsteraResult = {
  source: 'openplantbook',
  sourceSpeciesId: 'monstera_deliciosa',
  scientificName: 'Monstera deliciosa',
  displayName: 'Monstera',
  imageUrl: null,
};

const monsteraDetail: PlantSpecies = {
  ...buildSpeciesSummary(),
  commonNames: ['Monstera'],
  minEnvHumidity: null,
  maxEnvHumidity: null,
  sourceUpdatedAt: null,
  createdAt: '2026-07-01T00:00:00Z',
  updatedAt: '2026-07-01T00:00:00Z',
};

/** Moves the fake clock forward and lets the searches it starts finish. */
async function advanceTime(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

/** Renders the hook for a form that is open unless told otherwise. */
function renderSpeciesSelection(opened = true) {
  return renderHook(({ isOpened }) => usePlantSpeciesSelection({ opened: isOpened }), {
    initialProps: { isOpened: opened },
  });
}

describe('usePlantSpeciesSelection', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    searchPlantSpecies.mockReset().mockResolvedValue([monsteraResult]);
    fetchPlantSpeciesDetail.mockReset().mockResolvedValue(monsteraDetail);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('searches once typing pauses and shows a spinner from the first letter until the answer', async () => {
    const { result } = renderSpeciesSelection();

    act(() => result.current.handleSpeciesSearchChange('Mon'));
    expect(result.current.speciesSearchLoading).toBe(true);
    expect(searchPlantSpecies).not.toHaveBeenCalled();

    await advanceTime(300);

    expect(searchPlantSpecies).toHaveBeenCalledWith('Mon');
    expect(result.current.speciesSearchLoading).toBe(false);
    expect(result.current.speciesResults).toEqual([
      { value: 'monstera_deliciosa', label: 'Monstera', scientificName: 'Monstera deliciosa' },
    ]);
  });

  it('does not search a single letter and clears the options', async () => {
    const { result } = renderSpeciesSelection();
    act(() => result.current.handleSpeciesSearchChange('Mon'));
    await advanceTime(300);

    act(() => result.current.handleSpeciesSearchChange('M'));
    await advanceTime(300);

    expect(searchPlantSpecies).toHaveBeenCalledTimes(1);
    expect(result.current.speciesResults).toEqual([]);
    expect(result.current.speciesSearchLoading).toBe(false);
  });

  it('does not search while the form is closed', async () => {
    const { result } = renderSpeciesSelection(false);

    act(() => result.current.handleSpeciesSearchChange('Mon'));
    await advanceTime(300);

    expect(searchPlantSpecies).not.toHaveBeenCalled();
    expect(result.current.speciesSearchLoading).toBe(false);
  });

  it('says why a search failed and shows no options', async () => {
    searchPlantSpecies.mockRejectedValue(new Error('Search is down'));
    const { result } = renderSpeciesSelection();

    act(() => result.current.handleSpeciesSearchChange('Mon'));
    await advanceTime(300);

    expect(result.current.speciesError).toBe('Search is down');
    expect(result.current.speciesResults).toEqual([]);
    expect(result.current.speciesSearchLoading).toBe(false);
  });

  it('loads the chosen species and shows its name in the field', async () => {
    const { result } = renderSpeciesSelection();

    await act(async () => result.current.handleSpeciesSelect('monstera_deliciosa'));

    expect(fetchPlantSpeciesDetail).toHaveBeenCalledWith('monstera_deliciosa');
    expect(result.current.selectedSpecies).toBe(monsteraDetail);
    expect(result.current.speciesQuery).toBe('Monstera');
    expect(result.current.speciesDetailLoading).toBe(false);
  });

  it('forgets the choice and says why when the species cannot be loaded', async () => {
    fetchPlantSpeciesDetail.mockRejectedValue(new Error('Not found'));
    const { result } = renderSpeciesSelection();

    await act(async () => result.current.handleSpeciesSelect('monstera_deliciosa'));

    expect(result.current.selectedSpeciesId).toBeNull();
    expect(result.current.speciesError).toBe('Not found');
  });

  it('forgets the chosen species when the person types a different name', async () => {
    const { result } = renderSpeciesSelection();
    await act(async () => result.current.handleSpeciesSelect('monstera_deliciosa'));

    act(() => result.current.handleSpeciesSearchChange('Fern'));

    expect(result.current.selectedSpeciesId).toBeNull();
    expect(result.current.selectedSpecies).toBeNull();
    expect(result.current.speciesSearchLoading).toBe(true);
  });

  it('starts from the species of the plant being edited, with it among the options', () => {
    const { result } = renderSpeciesSelection();

    act(() => result.current.initializeSpecies(buildPlant({ species: buildSpeciesSummary() })));

    expect(result.current.selectedSpeciesId).toBe('monstera_deliciosa');
    expect(result.current.speciesQuery).toBe('Monstera');
    expect(result.current.speciesResults).toEqual([
      { value: 'monstera_deliciosa', label: 'Monstera', scientificName: 'Monstera deliciosa' },
    ]);
    expect(result.current.speciesSearchLoading).toBe(false);
  });

  it('starts empty for a new plant', () => {
    const { result } = renderSpeciesSelection();
    act(() => result.current.handleSpeciesSearchChange('Mon'));

    act(() => result.current.initializeSpecies(null));

    expect(result.current.speciesQuery).toBe('');
    expect(result.current.speciesResults).toEqual([]);
    expect(result.current.selectedSpecies).toBeNull();
  });
});
