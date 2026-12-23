import { describe, expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor } from '@/test/render';
import { buildPlant } from '@/test/builders/plant';
import PlantPhoto from './PlantPhoto';

const photoUrl = 'https://x.supabase.co/storage/v1/object/public/plant-images/user/abc.jpg';
const speciesPhotoUrl = 'https://images.example.org/monstera.jpg';

describe('PlantPhoto', () => {
  it('opens a full size view of the photo, and closes it again', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PlantPhoto plant={buildPlant({ name: 'Monstera', image_url: photoUrl })} />);

    expect(screen.getByRole('img', { name: 'Monstera' })).toHaveAttribute('src', photoUrl);
    await user.click(screen.getByRole('button', { name: 'View full size photo of Monstera' }));

    expect(screen.getByRole('dialog', { name: 'Full size photo of Monstera' })).toBeInTheDocument();
    expect(screen.getAllByAltText('Monstera')[1]).toHaveAttribute('src', photoUrl);

    await user.click(screen.getByRole('button', { name: 'Close full size photo' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'View full size photo of Monstera' })).toHaveFocus(),
    );
  });

  it('closes the full size view with the Escape key', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PlantPhoto plant={buildPlant({ name: 'Monstera', image_url: photoUrl })} />);
    await user.click(screen.getByRole('button', { name: 'View full size photo of Monstera' }));

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the photo of the species when the plant has none', () => {
    const plant = buildPlant({
      name: 'Monstera',
      species: {
        id: 7,
        source: 'openplantbook',
        sourceSpeciesId: 'monstera_deliciosa',
        scientificName: 'Monstera deliciosa',
        displayName: 'Monstera',
        imageUrl: speciesPhotoUrl,
        minSoilMoisture: 35,
        maxSoilMoisture: 60,
        minTemperatureCelsius: null,
        maxTemperatureCelsius: null,
        sunlight: null,
        soil: null,
        watering: null,
        fertilization: null,
        pruning: null,
      },
    });

    renderWithProviders(<PlantPhoto plant={plant} />);

    expect(screen.getByRole('img', { name: 'Monstera' })).toHaveAttribute('src', speciesPhotoUrl);
  });

  it('shows a drawing when there is no photo at all', () => {
    const { container } = renderWithProviders(<PlantPhoto plant={buildPlant({ image_url: null })} />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(container).toHaveTextContent('🪴');
  });
});
