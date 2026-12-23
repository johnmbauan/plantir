import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import SignInFormCard from './SignInFormCard';

describe('SignInFormCard', () => {
  it('shows the header, the subtitle and the fields it is given', () => {
    renderWithProviders(
      <SignInFormCard subtitle="Sign in to manage your plants" onSubmit={vi.fn()}>
        <input aria-label="Email" />
      </SignInFormCard>,
    );

    expect(screen.getByRole('heading', { name: 'Plantir' })).toBeInTheDocument();
    expect(screen.getByText('Sign in to manage your plants')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Email' })).toBeInTheDocument();
  });

  it('shows the notice when nothing went wrong', () => {
    renderWithProviders(
      <SignInFormCard subtitle="Sign in" notice="Your link expired." onSubmit={vi.fn()}>
        {null}
      </SignInFormCard>,
    );

    expect(screen.getByText('Your link expired.')).toBeInTheDocument();
  });

  it('shows the error in place of the notice', () => {
    renderWithProviders(
      <SignInFormCard subtitle="Sign in" notice="Your link expired." error="Wrong password." onSubmit={vi.fn()}>
        {null}
      </SignInFormCard>,
    );

    expect(screen.getByText('Wrong password.')).toBeInTheDocument();
    expect(screen.queryByText('Your link expired.')).not.toBeInTheDocument();
  });

  it('submits the form', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    renderWithProviders(
      <SignInFormCard subtitle="Sign in" onSubmit={onSubmit}>
        <button type="submit">Sign in now</button>
      </SignInFormCard>,
    );

    await user.click(screen.getByRole('button', { name: 'Sign in now' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
