import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor } from '@/test/render';
import { buildPlant } from '@/test/builders/plant';
import type { EnrichedPlant, PlantSpecies } from '@/types';
import PlantFormFields from './PlantFormFields';
import { usePlantForm } from './usePlantForm';

const createPlant = vi.fn();
const uploadPlantImage = vi.fn();
const deletePlantImage = vi.fn();
const searchPlantSpecies = vi.fn();
const fetchPlantSpeciesDetail = vi.fn();

vi.mock('@/services/plantService', () => ({
  createPlant: (...args: unknown[]) => createPlant(...args),
  updatePlant: vi.fn(),
  uploadPlantImage: (...args: unknown[]) => uploadPlantImage(...args),
  deletePlantImage: (...args: unknown[]) => deletePlantImage(...args),
}));

vi.mock('@/services/plantSpeciesService', () => ({
  searchPlantSpecies: (...args: unknown[]) => searchPlantSpecies(...args),
  fetchPlantSpeciesDetail: (...args: unknown[]) => fetchPlantSpeciesDetail(...args),
}));

vi.mock('@mantine/notifications', () => ({
  notifications: { show: vi.fn() },
}));

const speciesDetail: PlantSpecies = {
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

const monsteraResult = {
  source: 'openplantbook',
  sourceSpeciesId: 'monstera_deliciosa',
  scientificName: 'Monstera deliciosa',
  displayName: 'Monstera',
  imageUrl: 'https://cdn/monstera.jpg',
};

/** Shows the fields with a save button, the way the dialog and the edit page use them. */
function FormWithSaveButton({ plant }: { plant: EnrichedPlant | null }) {
  const form = usePlantForm({ plant, isActive: true, onSaved: () => {} });
  return (
    <>
      <PlantFormFields form={form} />
      <button type="button" onClick={() => void form.save()}>Save</button>
    </>
  );
}

/** Types a species and picks the first match. */
async function chooseMonstera(user: ReturnType<typeof userEvent.setup>) {
  const speciesInput = screen.getByRole('textbox', { name: 'Plant species (optional)' });
  await user.type(speciesInput, 'mons');
  await waitFor(() => expect(searchPlantSpecies).toHaveBeenCalledWith('mons'));
  await user.type(speciesInput, '{ArrowDown}{Enter}');
  await waitFor(() => expect(fetchPlantSpeciesDetail).toHaveBeenCalledWith('monstera_deliciosa'));
}

describe('PlantFormFields', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createPlant.mockResolvedValue({ id: 1 });
    searchPlantSpecies.mockResolvedValue([monsteraResult]);
    fetchPlantSpeciesDetail.mockResolvedValue(speciesDetail);
  });

  it('fills in the plant being edited', () => {
    const species = {
      id: 7,
      source: 'openplantbook',
      sourceSpeciesId: 'salvia_rosmarinus',
      scientificName: 'Salvia rosmarinus',
      displayName: 'Rosemary',
      imageUrl: null,
      minSoilMoisture: 20,
      maxSoilMoisture: 50,
      minTemperatureCelsius: null,
      maxTemperatureCelsius: null,
      sunlight: null,
      soil: null,
      watering: null,
      fertilization: null,
      pruning: null,
    };
    renderWithProviders(
      <FormWithSaveButton plant={buildPlant({ name: 'Rosemary', is_outdoor: true, potDepthClass: 'large', species })} />,
    );

    expect(screen.getByRole('textbox', { name: 'Plant species (optional)' })).toHaveValue('Rosemary');
    expect(screen.getByPlaceholderText('e.g. Ficus')).toHaveValue('Rosemary');
    expect(screen.getByRole('switch', { name: /Outdoor plant/i })).toBeChecked();
    expect(screen.getByRole('textbox', { name: 'Pot height' })).toHaveValue('40–60 cm');
  });

  it('explains why pot height matters', async () => {
    const user = userEvent.setup();
    renderWithProviders(<FormWithSaveButton plant={null} />);

    expect(screen.getByText('Pot height')).toBeInTheDocument();
    await user.hover(screen.getByRole('button', { name: 'Why pot height matters for moisture readings' }));

    expect(
      await screen.findByText(
        'In taller pots, the surface can dry out sooner than the soil below. Plantir uses pot height to give you more reliable moisture readings and watering alerts.',
      ),
    ).toBeInTheDocument();
  });

  it('saves the name, the place and the pot height chosen', async () => {
    const user = userEvent.setup();
    renderWithProviders(<FormWithSaveButton plant={null} />);

    await user.type(screen.getByPlaceholderText('e.g. Ficus'), 'Fiddle leaf');
    expect(screen.getByRole('switch', { name: /Outdoor plant/i })).not.toBeChecked();
    await user.click(screen.getByRole('switch', { name: /Outdoor plant/i }));
    await user.click(screen.getByRole('textbox', { name: 'Pot height' }));
    await user.click(await screen.findByRole('option', { name: '40–60 cm', hidden: true }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(createPlant).toHaveBeenCalledWith('Fiddle leaf', null, null, true, 'large');
  });

  it('saves the species chosen, and shows its care guidance', async () => {
    const user = userEvent.setup();
    renderWithProviders(<FormWithSaveButton plant={null} />);
    await user.type(screen.getByPlaceholderText('e.g. Ficus'), 'My Plant');

    await chooseMonstera(user);
    await user.click(screen.getByRole('button', { name: 'View care guidance' }));
    expect(screen.getByText('18°C - 30°C')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(createPlant).toHaveBeenCalledWith('My Plant', null, 7, false, null);
  });

  it('forgets a species the person says is wrong', async () => {
    const user = userEvent.setup();
    renderWithProviders(<FormWithSaveButton plant={null} />);
    await user.type(screen.getByPlaceholderText('e.g. Ficus'), 'My Plant');
    await chooseMonstera(user);
    expect(screen.getByText('Care guidance')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Not the right species' }));
    expect(screen.queryByText('Care guidance')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(createPlant).toHaveBeenCalledWith('My Plant', null, null, false, null);
  });

  it('uses the photo of the species when the person picks it', async () => {
    const user = userEvent.setup();
    renderWithProviders(<FormWithSaveButton plant={null} />);
    await user.type(screen.getByPlaceholderText('e.g. Ficus'), 'My Plant');
    await chooseMonstera(user);

    await user.click(screen.getByRole('radio', { name: 'Use species photo' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(uploadPlantImage).not.toHaveBeenCalled();
    expect(createPlant).toHaveBeenCalledWith('My Plant', 'https://cdn/monstera.jpg', 7, false, null);
  });

  it('uploads a photo the person picks', async () => {
    const user = userEvent.setup();
    uploadPlantImage.mockResolvedValue('https://cdn/plant.jpg');
    const file = new File(['img'], 'plant.jpg', { type: 'image/jpeg' });
    renderWithProviders(<FormWithSaveButton plant={null} />);

    await user.upload(screen.getByLabelText('Plant photo file'), file);
    await user.type(screen.getByPlaceholderText('e.g. Ficus'), 'Ficus');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(uploadPlantImage).toHaveBeenCalledWith(file);
    expect(createPlant).toHaveBeenCalledWith('Ficus', 'https://cdn/plant.jpg', null, false, null);
  });
});
