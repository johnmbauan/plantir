import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import { FormActionsFooter } from './FormActionsFooter';

function renderFooter(overrides: Partial<Parameters<typeof FormActionsFooter>[0]> = {}) {
  const props = {
    submitLabel: 'Save',
    canSubmit: true,
    saving: false,
    onCancel: vi.fn(),
    onSubmit: vi.fn(),
    ...overrides,
  };
  renderWithProviders(<FormActionsFooter {...props} />);
  return props;
}

describe('FormActionsFooter', () => {
  it('disables the submit button when the form cannot be submitted', () => {
    renderFooter({ canSubmit: false });

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('submits when the submit button is clicked', async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderFooter();

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('cancels when cancel is clicked', async () => {
    const user = userEvent.setup();
    const { onCancel } = renderFooter();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('shows the saving label and disables both buttons while saving', () => {
    renderFooter({ saving: true });

    expect(screen.getByRole('button', { name: 'Saving...' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  });

  it('shows the helper text it is given', () => {
    renderFooter({ helperText: 'Name is required' });

    expect(screen.getByText('Name is required')).toBeInTheDocument();
  });
});
