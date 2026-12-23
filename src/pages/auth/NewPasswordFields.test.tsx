import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import NewPasswordFields from './NewPasswordFields';

describe('NewPasswordFields', () => {
  it('passes what the person types to each field', async () => {
    const user = userEvent.setup();
    const onPasswordChange = vi.fn();
    const onConfirmPasswordChange = vi.fn();
    renderWithProviders(
      <NewPasswordFields
        passwordLabel="New password"
        confirmPasswordLabel="Confirm new password"
        password=""
        confirmPassword=""
        onPasswordChange={onPasswordChange}
        onConfirmPasswordChange={onConfirmPasswordChange}
      />,
    );

    await user.type(screen.getByLabelText(/^New password/), 'S');
    await user.type(screen.getByLabelText(/^Confirm new password/), 'T');

    expect(onPasswordChange).toHaveBeenCalledWith('S');
    expect(onConfirmPasswordChange).toHaveBeenCalledWith('T');
  });
});
