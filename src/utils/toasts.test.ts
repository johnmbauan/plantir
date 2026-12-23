import { beforeEach, describe, expect, it, vi } from 'vitest';
import { showErrorToast, showSuccessToast } from './toasts';

const show = vi.fn();

vi.mock('@mantine/notifications', () => ({
  notifications: { show: (...args: unknown[]) => show(...args) },
}));

describe('toasts', () => {
  beforeEach(() => {
    show.mockReset();
  });

  it('shows what an error says under the default title', () => {
    showErrorToast(new Error('Network down'));

    expect(show).toHaveBeenCalledWith({ color: 'red', title: 'Error', message: 'Network down' });
  });

  it('shows the message of an error that is not an Error, such as a database error', () => {
    showErrorToast({ message: 'permission denied', code: '42501' }, 'Clear failed');

    expect(show).toHaveBeenCalledWith({ color: 'red', title: 'Clear failed', message: 'permission denied' });
  });

  it('shows a text as it is', () => {
    showErrorToast('Could not save.');

    expect(show).toHaveBeenCalledWith({ color: 'red', title: 'Error', message: 'Could not save.' });
  });

  it('shows a green toast for something that worked', () => {
    showSuccessToast('Saved', 'Your plant was updated.');

    expect(show).toHaveBeenCalledWith({ color: 'green', title: 'Saved', message: 'Your plant was updated.' });
  });
});
