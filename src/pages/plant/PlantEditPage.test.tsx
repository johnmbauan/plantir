import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { renderWithProviders, screen, within } from '@/test/render';
import { buildPlant } from '@/test/builders/plant';
import PlantEditPage from './PlantEditPage';

const fetchPlant = vi.fn();
const updatePlant = vi.fn();
const deletePlant = vi.fn();

vi.mock('@/services/plantService', () => ({
  fetchPlant: (...args: unknown[]) => fetchPlant(...args),
  updatePlant: (...args: unknown[]) => updatePlant(...args),
  deletePlant: (...args: unknown[]) => deletePlant(...args),
  createPlant: vi.fn(),
  uploadPlantImage: vi.fn(),
  deletePlantImage: vi.fn(),
}));

vi.mock('@/services/plantSpeciesService', () => ({
  searchPlantSpecies: vi.fn().mockResolvedValue([]),
  fetchPlantSpeciesDetail: vi.fn(),
}));

vi.mock('@mantine/notifications', () => ({
  notifications: { show: vi.fn() },
}));

const monstera = buildPlant({ id: 5, name: 'Monstera' });

function renderPage(route = '/plants/5/edit') {
  return renderWithProviders(
    <Routes>
      <Route path="/plants" element={<p>Plants list</p>} />
      <Route path="/plants/:plantId" element={<p>Plant page</p>} />
      <Route path="/plants/:plantId/edit" element={<PlantEditPage />} />
    </Routes>,
    { route },
  );
}

describe('PlantEditPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchPlant.mockImplementation(async (plantId: number) => (plantId === monstera.id ? monstera : null));
    updatePlant.mockResolvedValue(undefined);
    deletePlant.mockResolvedValue(undefined);
  });

  it('fills in the plant, and goes back to its page once saved', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole('heading', { level: 1, name: 'Edit Monstera' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Monstera' })).toHaveAttribute('href', '/plants/5');
    const nameInput = screen.getByPlaceholderText('e.g. Ficus');
    expect(nameInput).toHaveValue('Monstera');
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();

    await user.clear(nameInput);
    await user.type(nameInput, 'Big Monstera');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(updatePlant).toHaveBeenCalledWith(5, 'Big Monstera', null, null, false, null);
    expect(await screen.findByText('Plant page')).toBeInTheDocument();
  });

  it('goes back to the plant on Cancel, once the person agrees to lose their changes', async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    renderPage();
    await user.type(await screen.findByPlaceholderText('e.g. Ficus'), ' Deliciosa');

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(confirm).toHaveBeenCalledWith('Discard unsaved changes?');
    expect(screen.getByRole('heading', { level: 1, name: 'Edit Monstera' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByText('Plant page')).toBeInTheDocument();
  });

  it('deletes the plant, then shows the list of plants', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('Removes the plant from Plantir. Its sensor stays, ready to go in another plant.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete Monstera' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }));

    expect(deletePlant).toHaveBeenCalledWith(5);
    expect(await screen.findByText('Plants list')).toBeInTheDocument();
  });

  it('says so when the plant is not in the list', async () => {
    renderPage('/plants/99/edit');

    expect(await screen.findByRole('heading', { name: 'This plant is not in your list' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to your plants' })).toHaveAttribute('href', '/plants');
  });

  it('says the plant could not be loaded, and loads it again on request', async () => {
    const user = userEvent.setup();
    fetchPlant.mockRejectedValueOnce(new Error('Down'));
    renderPage();
    expect(screen.getByRole('generic', { busy: true })).toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Edit Monstera' })).toBeInTheDocument();
  });
});
