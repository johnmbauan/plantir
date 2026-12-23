import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildPlant } from '@/test/builders/plant';
import type { EnrichedPlant, PlantSpecies } from '@/types';
import { usePlantForm } from './usePlantForm';

const createPlant = vi.fn();
const updatePlant = vi.fn();
const uploadPlantImage = vi.fn();
const deletePlantImage = vi.fn();
const fetchPlantSpeciesDetail = vi.fn();
const showNotification = vi.fn();

vi.mock('@/services/plantService', () => ({
  createPlant: (...args: unknown[]) => createPlant(...args),
  updatePlant: (...args: unknown[]) => updatePlant(...args),
  uploadPlantImage: (...args: unknown[]) => uploadPlantImage(...args),
  deletePlantImage: (...args: unknown[]) => deletePlantImage(...args),
}));

vi.mock('@/services/plantSpeciesService', () => ({
  searchPlantSpecies: vi.fn().mockResolvedValue([]),
  fetchPlantSpeciesDetail: (...args: unknown[]) => fetchPlantSpeciesDetail(...args),
}));

vi.mock('@mantine/notifications', () => ({
  notifications: { show: (...args: unknown[]) => showNotification(...args) },
}));

const monsteraSpecies: PlantSpecies = {
  id: 7,
  source: 'openplantbook',
  sourceSpeciesId: 'monstera_deliciosa',
  scientificName: 'Monstera deliciosa',
  displayName: 'Monstera',
  imageUrl: 'https://cdn/monstera.jpg',
  minSoilMoisture: 35,
  maxSoilMoisture: 60,
  commonNames: ['Monstera'],
  minEnvHumidity: 40,
  maxEnvHumidity: 70,
  minTemperatureCelsius: 18,
  maxTemperatureCelsius: 30,
  sunlight: 'Bright indirect light',
  soil: 'Well draining',
  watering: 'Keep slightly moist',
  fertilization: 'Monthly',
  pruning: 'As needed',
  sourceUpdatedAt: null,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

/** Renders the form of a plant, open, and returns what is needed to look at it and the saved call. */
function renderForm(plant: EnrichedPlant | null = null) {
  const onSaved = vi.fn();
  const { result } = renderHook(() => usePlantForm({ plant, isActive: true, onSaved }));
  return { result, onSaved };
}

describe('usePlantForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    createPlant.mockResolvedValue({ id: 1 });
    updatePlant.mockResolvedValue(undefined);
    fetchPlantSpeciesDetail.mockResolvedValue(monsteraSpecies);
  });

  it('starts empty for a new plant, and cannot save without a name', async () => {
    const { result, onSaved } = renderForm();

    expect(result.current.name).toBe('');
    expect(result.current.canSave).toBe(false);
    await act(() => result.current.save());

    expect(createPlant).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('creates a new plant, and says so', async () => {
    const { result, onSaved } = renderForm();

    act(() => {
      result.current.setName('  Gardenia ');
      result.current.setIsOutdoor(true);
      result.current.setPotDepthClass('large');
    });
    await act(() => result.current.save());

    expect(createPlant).toHaveBeenCalledWith('Gardenia', null, null, true, 'large');
    expect(showNotification).toHaveBeenCalledWith(expect.objectContaining({ title: 'Saved', message: 'Plant created successfully' }));
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('starts from the plant being edited, and has nothing to save until something changes', async () => {
    const plant = buildPlant({ id: 5, name: 'Monstera', is_outdoor: true, potDepthClass: 'large' });
    const { result } = renderForm(plant);

    expect(result.current).toEqual(
      expect.objectContaining({ name: 'Monstera', isOutdoor: true, potDepthClass: 'large', isDirty: false }),
    );
    await act(() => result.current.save());
    expect(updatePlant).not.toHaveBeenCalled();
  });

  it('updates the plant being edited', async () => {
    const { result, onSaved } = renderForm(buildPlant({ id: 5, name: 'Monstera' }));

    act(() => result.current.setName('Big Monstera'));
    await act(() => result.current.save());

    expect(updatePlant).toHaveBeenCalledWith(5, 'Big Monstera', null, null, false, null);
    expect(showNotification).toHaveBeenCalledWith(expect.objectContaining({ message: 'Plant updated successfully' }));
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('saves the first species of a plant that had none', async () => {
    const { result } = renderForm(buildPlant({ id: 5, name: 'Monstera', speciesId: null, species: null }));

    await act(() => result.current.species.handleSpeciesSelect('monstera_deliciosa'));
    expect(result.current.isDirty).toBe(true);
    await act(() => result.current.save());

    expect(updatePlant).toHaveBeenCalledWith(5, 'Monstera', null, 7, false, null);
  });

  it('uploads a photo of the person, in place of the one the plant had', async () => {
    uploadPlantImage.mockResolvedValue('https://cdn/new.jpg');
    const file = new File(['img'], 'plant.jpg', { type: 'image/jpeg' });
    const { result } = renderForm(buildPlant({ id: 5, name: 'Monstera', image_url: 'https://cdn/old.jpg' }));

    act(() => result.current.chooseImageFile(file));
    await act(() => result.current.save());

    expect(deletePlantImage).toHaveBeenCalledWith('https://cdn/old.jpg');
    expect(uploadPlantImage).toHaveBeenCalledWith(file);
    expect(updatePlant).toHaveBeenCalledWith(5, 'Monstera', 'https://cdn/new.jpg', null, false, null);
  });

  it('uses the photo of the species, and removes the photo it replaces', async () => {
    const { result } = renderForm(buildPlant({ id: 5, name: 'Monstera', image_url: 'https://cdn/old.jpg' }));
    await act(() => result.current.species.handleSpeciesSelect('monstera_deliciosa'));
    expect(result.current.speciesImageAvailable).toBe(true);

    act(() => result.current.choosePhotoSource('species'));
    await act(() => result.current.save());

    expect(uploadPlantImage).not.toHaveBeenCalled();
    expect(deletePlantImage).toHaveBeenCalledWith('https://cdn/old.jpg');
    expect(updatePlant).toHaveBeenCalledWith(5, 'Monstera', 'https://cdn/monstera.jpg', 7, false, null);
  });

  it('keeps a photo of the person when the species has none', async () => {
    fetchPlantSpeciesDetail.mockResolvedValue({ ...monsteraSpecies, imageUrl: null });
    const { result } = renderForm();
    await act(() => result.current.species.handleSpeciesSelect('monstera_deliciosa'));

    act(() => result.current.choosePhotoSource('species'));

    expect(result.current.species.useSpeciesImage).toBe(false);
  });

  it('says why saving failed, and keeps the form as it was', async () => {
    createPlant.mockRejectedValue(new Error('Save failed'));
    const { result, onSaved } = renderForm();

    act(() => result.current.setName('Ficus'));
    await act(() => result.current.save());

    expect(showNotification).toHaveBeenCalledWith(expect.objectContaining({ title: 'Error', message: 'Save failed' }));
    expect(onSaved).not.toHaveBeenCalled();
    expect(result.current.name).toBe('Ficus');
    expect(result.current.saving).toBe(false);
  });

  it('asks before throwing away changes', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { result } = renderForm(buildPlant({ name: 'Monstera' }));

    expect(result.current.confirmDiscardingChanges()).toBe(true);
    expect(confirm).not.toHaveBeenCalled();

    act(() => result.current.setName('Ficus'));
    expect(result.current.confirmDiscardingChanges()).toBe(false);
    expect(confirm).toHaveBeenCalledWith('Discard unsaved changes?');
  });

  it('cannot be left while it saves', async () => {
    let finishSaving = () => {};
    createPlant.mockReturnValue(new Promise<void>((resolve) => { finishSaving = resolve; }));
    const { result } = renderForm();
    act(() => result.current.setName('Ficus'));

    act(() => void result.current.save());
    await waitFor(() => expect(result.current.saving).toBe(true));
    expect(result.current.confirmDiscardingChanges()).toBe(false);

    await act(async () => finishSaving());
  });
});
