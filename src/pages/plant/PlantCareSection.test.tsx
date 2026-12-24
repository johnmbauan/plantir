import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import { buildPlant } from '@/test/builders/plant';
import type { PlantSpeciesSummary } from '@/types';
import PlantCareSection from './PlantCareSection';

const translation = vi.hoisted(() => ({ isTranslating: false }));

vi.mock('@/components/plants/species/useSpeciesCareTranslation', () => ({
  useSpeciesCareTranslation: (care: Record<string, unknown>) => ({ care, isTranslating: translation.isTranslating }),
}));

const basil: PlantSpeciesSummary = {
  id: 1,
  source: 'openplantbook',
  sourceSpeciesId: 'ocimum_basilicum',
  scientificName: 'Ocimum basilicum',
  displayName: 'basil',
  imageUrl: null,
  minSoilMoisture: 20,
  maxSoilMoisture: 60,
  minTemperatureCelsius: 12,
  maxTemperatureCelsius: 32,
  sunlight: 'Bright, indirect light.',
  watering: 'When the soil drops under 28%.',
  soil: 'Peat, or soil with added nutrients.',
  fertilization: null,
  pruning: null,
};

/** Reads the care list as pairs of topic and guidance. */
function readCareList(): string[][] {
  const guidance = screen.getAllByRole('definition');
  return screen.getAllByRole('term').map((topic, index) => [topic.textContent!, guidance[index].textContent!]);
}

describe('PlantCareSection', () => {
  it('lists how to look after the species, leaving out what is not known', () => {
    renderWithProviders(<PlantCareSection plant={buildPlant({ species: basil })} onChooseSpecies={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Care' })).toBeInTheDocument();
    expect(readCareList()).toEqual([
      ['Light', 'Bright, indirect light.'],
      ['Water', 'When the soil drops under 28%. Basil does best between 20 and 60% moisture.'],
      ['Temperature', 'Between 12 and 32 °C.'],
      ['Soil', 'Peat, or soil with added nutrients.'],
    ]);
  });

  it('ends the watering advice with a full stop before the moisture the species likes', () => {
    renderWithProviders(
      <PlantCareSection plant={buildPlant({ species: { ...basil, watering: 'Keep soil moist, avoid waterlogging' } })} onChooseSpecies={vi.fn()} />,
    );

    expect(readCareList()).toContainEqual([
      'Water',
      'Keep soil moist, avoid waterlogging. Basil does best between 20 and 60% moisture.',
    ]);
  });

  it('gives the moisture the species likes even without watering advice', () => {
    renderWithProviders(<PlantCareSection plant={buildPlant({ species: { ...basil, watering: null } })} onChooseSpecies={vi.fn()} />);

    expect(readCareList()).toContainEqual(['Water', 'Basil does best between 20 and 60% moisture.']);
  });

  it('says when there is no guidance for the species', () => {
    const species = {
      ...basil,
      minSoilMoisture: null,
      maxTemperatureCelsius: null,
      sunlight: null,
      watering: null,
      soil: null,
    };

    renderWithProviders(<PlantCareSection plant={buildPlant({ species })} onChooseSpecies={vi.fn()} />);

    expect(screen.getByText('There is no care guidance for Basil yet.')).toBeInTheDocument();
  });

  it('waits for the guidance to be translated', () => {
    translation.isTranslating = true;

    renderWithProviders(<PlantCareSection plant={buildPlant({ species: basil })} onChooseSpecies={vi.fn()} />);

    expect(screen.getByText('Translating care guidance…')).toBeInTheDocument();
    translation.isTranslating = false;
  });

  it('asks for the species of a plant that has none, and opens the dialog that edits the plant', async () => {
    const user = userEvent.setup();
    const onChooseSpecies = vi.fn();
    renderWithProviders(<PlantCareSection plant={buildPlant({ id: 4, species: null })} onChooseSpecies={onChooseSpecies} />);

    expect(screen.getByText('Choose its species to see how to look after it.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Choose a species' }));
    expect(onChooseSpecies).toHaveBeenCalledTimes(1);
  });
});
