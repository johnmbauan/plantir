import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, within } from '@/test/render';
import AddPlantModal from './AddPlantModal';

const createPlant = vi.fn();
const onClose = vi.fn();
const onAdded = vi.fn();

vi.mock('@/services/plantService', () => ({
  createPlant: (...args: unknown[]) => createPlant(...args),
  updatePlant: vi.fn(),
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

function getDialog() {
  return screen.getByRole('dialog');
}

describe('AddPlantModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    createPlant.mockResolvedValue({ id: 1 });
  });

  it('shows an empty form that cannot be sent without a name', () => {
    renderWithProviders(<AddPlantModal opened onClose={onClose} onAdded={onAdded} />);

    const dialog = getDialog();
    expect(within(dialog).getByRole('heading', { name: 'Add plant' })).toBeInTheDocument();
    expect(within(dialog).getByPlaceholderText('e.g. Ficus')).toHaveValue('');
    expect(within(dialog).getByRole('button', { name: 'Add plant' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });

  it('adds the plant, then closes', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AddPlantModal opened onClose={onClose} onAdded={onAdded} />);

    await user.type(within(getDialog()).getByPlaceholderText('e.g. Ficus'), 'Ficus');
    await user.click(within(getDialog()).getByRole('button', { name: 'Add plant' }));

    expect(createPlant).toHaveBeenCalledWith('Ficus', null, null, false, null);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onAdded).toHaveBeenCalledTimes(1);
  });

  it('stays open when the plant could not be added', async () => {
    const user = userEvent.setup();
    createPlant.mockRejectedValue(new Error('Save failed'));
    renderWithProviders(<AddPlantModal opened onClose={onClose} onAdded={onAdded} />);

    await user.type(within(getDialog()).getByPlaceholderText('e.g. Ficus'), 'Ficus');
    await user.click(within(getDialog()).getByRole('button', { name: 'Add plant' }));

    expect(onClose).not.toHaveBeenCalled();
    expect(onAdded).not.toHaveBeenCalled();
  });

  it('closes on Cancel', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AddPlantModal opened onClose={onClose} onAdded={onAdded} />);

    await user.click(within(getDialog()).getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('asks before closing with a name typed, and stays open when the person says no', async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    renderWithProviders(<AddPlantModal opened onClose={onClose} onAdded={onAdded} />);

    await user.type(within(getDialog()).getByPlaceholderText('e.g. Ficus'), 'Ficus');
    await user.click(within(getDialog()).getByRole('button', { name: 'Cancel' }));

    expect(confirm).toHaveBeenCalledWith('Discard unsaved changes?');
    expect(onClose).not.toHaveBeenCalled();
  });
});
