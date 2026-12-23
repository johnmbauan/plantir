import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor, within } from '@/test/render';
import ConfirmDeleteModal from './ConfirmDeleteModal';

const onClose = vi.fn();
const onConfirm = vi.fn();

vi.mock('@mantine/notifications', () => ({
  notifications: { show: vi.fn() },
}));

function renderModal() {
  return renderWithProviders(
    <ConfirmDeleteModal opened title="Delete the fern" onClose={onClose} onConfirm={onConfirm}>
      This cannot be undone.
    </ConfirmDeleteModal>,
  );
}

function getDialog() {
  return screen.getByRole('dialog');
}

describe('ConfirmDeleteModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    onConfirm.mockResolvedValue(undefined);
  });

  it('shows the title and the words it is given', () => {
    renderModal();

    expect(within(getDialog()).getByText('Delete the fern')).toBeInTheDocument();
    expect(within(getDialog()).getByText('This cannot be undone.')).toBeInTheDocument();
  });

  it('closes from the button in the header', async () => {
    const user = userEvent.setup();
    renderModal();

    await user.click(within(getDialog()).getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes without deleting when cancel is clicked', async () => {
    const user = userEvent.setup();
    renderModal();

    await user.click(within(getDialog()).getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('deletes when Delete is clicked', async () => {
    const user = userEvent.setup();
    renderModal();

    await user.click(within(getDialog()).getByRole('button', { name: 'Delete' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('shows the Delete button as working until the deletion ends', async () => {
    const user = userEvent.setup();
    let finishDeleting!: () => void;
    onConfirm.mockReturnValue(new Promise<void>((resolve) => { finishDeleting = resolve; }));
    renderModal();

    await user.click(within(getDialog()).getByRole('button', { name: 'Delete' }));

    const deleteButton = within(getDialog()).getByRole('button', { name: 'Delete' });
    expect(deleteButton).toHaveAttribute('data-loading', 'true');
    finishDeleting();
    await waitFor(() => expect(deleteButton).not.toHaveAttribute('data-loading'));
  });

  it('shows an error toast and stays open when the deletion fails', async () => {
    const user = userEvent.setup();
    const { notifications } = await import('@mantine/notifications');
    onConfirm.mockRejectedValue(new Error('Delete failed'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    renderModal();

    await user.click(within(getDialog()).getByRole('button', { name: 'Delete' }));

    expect(notifications.show).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Error', message: 'Delete failed' }),
    );
    expect(onClose).not.toHaveBeenCalled();
  });
});
