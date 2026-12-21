import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, within } from '@/test/render';
import NavDrawer from '@/components/NavDrawer';

describe('NavDrawer', () => {
  it('shows navigation links when opened', () => {
    renderWithProviders(
      <NavDrawer opened onClose={vi.fn()} />,
    );

    expect(screen.getByRole('link', { name: 'Plantir home' })).toBeInTheDocument();
    expect(within(screen.getByRole('link', { name: 'Plantir home' })).getByTestId('brand-logo-mark')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Plants Center' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Garden' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Profile' })).not.toBeInTheDocument();
  });

  it('closes from the button in the header', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<NavDrawer opened onClose={onClose} />);

    await user.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledOnce();
  });

  it('shows admin link for admin users', () => {
    renderWithProviders(
      <NavDrawer opened onClose={vi.fn()} isAdmin />,
    );

    expect(screen.getByRole('link', { name: 'Admin' })).toBeInTheDocument();
  });

  it('hides admin link for non-admin users', () => {
    renderWithProviders(
      <NavDrawer opened onClose={vi.fn()} />,
    );

    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
  });
});
