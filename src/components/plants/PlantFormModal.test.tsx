import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, within } from '@/test/render';
import { buildPlant } from '@/test/builders/plant';
import PlantFormModal from './PlantFormModal';

const createPlant = vi.fn();
const updatePlant = vi.fn();
const fetchPlant = vi.fn();
const onClose = vi.fn();
const onSaved = vi.fn();
const onDelete = vi.fn();

vi.mock('@/services/plantService', () => ({
  createPlant: (...args: unknown[]) => createPlant(...args),
  updatePlant: (...args: unknown[]) => updatePlant(...args),
  fetchPlant: (...args: unknown[]) => fetchPlant(...args),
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
/** The same plant as saved, renamed after the page last loaded it. */
const savedMonstera = buildPlant({ id: 5, name: 'Monstera deliciosa' });

function getDialog() {
  return screen.getByRole('dialog');
}

describe('PlantFormModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    createPlant.mockResolvedValue({ id: 1 });
    updatePlant.mockResolvedValue(undefined);
    fetchPlant.mockResolvedValue(monstera);
  });

  describe('adding a plant', () => {
    it('shows an empty form that cannot be sent without a name, and no delete button', () => {
      renderWithProviders(<PlantFormModal opened plant={null} onClose={onClose} onSaved={onSaved} onDelete={onDelete} />);

      const dialog = getDialog();
      expect(within(dialog).getByRole('heading', { name: 'Add plant' })).toBeInTheDocument();
      expect(within(dialog).getByPlaceholderText('e.g. Ficus')).toHaveValue('');
      expect(within(dialog).getByRole('button', { name: 'Add plant' })).toBeDisabled();
      expect(within(dialog).getByRole('button', { name: 'Close' })).toBeInTheDocument();
      expect(within(dialog).queryByRole('button', { name: 'Delete plant' })).not.toBeInTheDocument();
    });

    it('adds the plant, then closes', async () => {
      const user = userEvent.setup();
      renderWithProviders(<PlantFormModal opened plant={null} onClose={onClose} onSaved={onSaved} />);

      await user.type(within(getDialog()).getByPlaceholderText('e.g. Ficus'), 'Ficus');
      await user.click(within(getDialog()).getByRole('button', { name: 'Add plant' }));

      expect(createPlant).toHaveBeenCalledWith('Ficus', null, null, false, null);
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onSaved).toHaveBeenCalledTimes(1);
    });

    it('stays open when the plant could not be added', async () => {
      const user = userEvent.setup();
      createPlant.mockRejectedValue(new Error('Save failed'));
      renderWithProviders(<PlantFormModal opened plant={null} onClose={onClose} onSaved={onSaved} />);

      await user.type(within(getDialog()).getByPlaceholderText('e.g. Ficus'), 'Ficus');
      await user.click(within(getDialog()).getByRole('button', { name: 'Add plant' }));

      expect(onClose).not.toHaveBeenCalled();
      expect(onSaved).not.toHaveBeenCalled();
    });

    it('closes on Cancel', async () => {
      const user = userEvent.setup();
      renderWithProviders(<PlantFormModal opened plant={null} onClose={onClose} onSaved={onSaved} />);

      await user.click(within(getDialog()).getByRole('button', { name: 'Cancel' }));

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('asks before closing with a name typed, and stays open when the person says no', async () => {
      const user = userEvent.setup();
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
      renderWithProviders(<PlantFormModal opened plant={null} onClose={onClose} onSaved={onSaved} />);

      await user.type(within(getDialog()).getByPlaceholderText('e.g. Ficus'), 'Ficus');
      await user.click(within(getDialog()).getByRole('button', { name: 'Cancel' }));

      expect(confirm).toHaveBeenCalledWith('Discard unsaved changes?');
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  describe('editing a plant', () => {
    /** Opens the dialog on a plant and waits until it has read the plant and shows the form. */
    async function openDialogOnPlantAndWaitForForm(props: { onDelete?: () => void } = {}) {
      renderWithProviders(<PlantFormModal opened plant={monstera} onClose={onClose} onSaved={onSaved} {...props} />);
      return within(getDialog()).findByPlaceholderText('e.g. Ficus');
    }

    it('names the plant under the title and fills in the form, which cannot be saved until something changes', async () => {
      const nameInput = await openDialogOnPlantAndWaitForForm();

      const dialog = getDialog();
      expect(within(dialog).getByText('Edit plant')).toBeInTheDocument();
      expect(within(dialog).getByText('Monstera')).toBeInTheDocument();
      expect(nameInput).toHaveValue('Monstera');
      expect(within(dialog).getByRole('button', { name: 'Save changes' })).toBeDisabled();
      expect(fetchPlant).toHaveBeenCalledWith(5);
    });

    it('shows a placeholder while it reads the plant, and closes from it without asking', async () => {
      const user = userEvent.setup();
      const confirm = vi.spyOn(window, 'confirm');
      fetchPlant.mockReturnValue(new Promise(() => {}));
      renderWithProviders(<PlantFormModal opened plant={monstera} onClose={onClose} onSaved={onSaved} />);

      const dialog = getDialog();
      expect(within(dialog).getByText('Edit plant')).toBeInTheDocument();
      expect(within(dialog).getByRole('generic', { busy: true })).toBeInTheDocument();
      expect(within(dialog).queryByPlaceholderText('e.g. Ficus')).not.toBeInTheDocument();

      await user.click(within(dialog).getByRole('button', { name: 'Close' }));
      expect(confirm).not.toHaveBeenCalled();
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('fills in the plant as saved, not the copy the page shows, so saving cannot undo an earlier save', async () => {
      const user = userEvent.setup();
      fetchPlant.mockResolvedValue(savedMonstera);
      const nameInput = await openDialogOnPlantAndWaitForForm();

      expect(nameInput).toHaveValue('Monstera deliciosa');
      await user.click(within(getDialog()).getByRole('switch', { name: /Outdoor plant/ }));
      await user.click(within(getDialog()).getByRole('button', { name: 'Save changes' }));

      expect(updatePlant).toHaveBeenCalledWith(5, 'Monstera deliciosa', null, null, true, null);
    });

    it('says the plant could not be read, and reads it again on request', async () => {
      const user = userEvent.setup();
      fetchPlant.mockRejectedValueOnce(new Error('Down')).mockResolvedValue(monstera);
      renderWithProviders(<PlantFormModal opened plant={monstera} onClose={onClose} onSaved={onSaved} />);

      expect(await within(getDialog()).findByText('This plant could not be loaded')).toBeInTheDocument();
      await user.click(within(getDialog()).getByRole('button', { name: 'Try again' }));

      expect(await within(getDialog()).findByPlaceholderText('e.g. Ficus')).toHaveValue('Monstera');
    });

    it('says so when the plant is no longer in the list', async () => {
      fetchPlant.mockResolvedValue(null);
      renderWithProviders(<PlantFormModal opened plant={monstera} onClose={onClose} onSaved={onSaved} />);

      expect(await within(getDialog()).findByText('This plant is not in your list')).toBeInTheDocument();
      expect(within(getDialog()).queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
      expect(within(getDialog()).queryByPlaceholderText('e.g. Ficus')).not.toBeInTheDocument();
    });

    it('saves the changes, then closes', async () => {
      const user = userEvent.setup();
      const nameInput = await openDialogOnPlantAndWaitForForm();

      await user.clear(nameInput);
      await user.type(nameInput, 'Big Monstera');
      await user.click(within(getDialog()).getByRole('button', { name: 'Save changes' }));

      expect(updatePlant).toHaveBeenCalledWith(5, 'Big Monstera', null, null, false, null);
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onSaved).toHaveBeenCalledTimes(1);
    });

    it('asks to delete the plant straight away when nothing was changed', async () => {
      const user = userEvent.setup();
      const confirm = vi.spyOn(window, 'confirm');
      await openDialogOnPlantAndWaitForForm({ onDelete });

      await user.click(within(getDialog()).getByRole('button', { name: 'Delete plant' }));

      expect(confirm).not.toHaveBeenCalled();
      expect(onDelete).toHaveBeenCalledTimes(1);
      expect(onClose).not.toHaveBeenCalled();
    });

    it('asks before throwing away changes to delete the plant, and stays on the form when the person says no', async () => {
      const user = userEvent.setup();
      const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
      const nameInput = await openDialogOnPlantAndWaitForForm({ onDelete });
      await user.type(nameInput, ' Deliciosa');

      await user.click(within(getDialog()).getByRole('button', { name: 'Delete plant' }));
      expect(confirm).toHaveBeenCalledWith('Discard unsaved changes?');
      expect(onDelete).not.toHaveBeenCalled();
      expect(nameInput).toHaveValue('Monstera Deliciosa');

      await user.click(within(getDialog()).getByRole('button', { name: 'Delete plant' }));
      expect(onDelete).toHaveBeenCalledTimes(1);
    });

    it('shows no delete button when it is not given a way to delete', async () => {
      await openDialogOnPlantAndWaitForForm();

      expect(within(getDialog()).queryByRole('button', { name: 'Delete plant' })).not.toBeInTheDocument();
    });
  });
});
