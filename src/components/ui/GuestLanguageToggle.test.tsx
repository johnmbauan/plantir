import { describe, it, expect, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import { renderWithProviders, screen } from '@/test/render';
import { GUEST_LOCALE_STORAGE_KEY } from '@/i18n/guestLocale';
import GuestLanguageToggle from './GuestLanguageToggle';

describe('GuestLanguageToggle', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
  });

  it('shows the language in use', () => {
    renderWithProviders(<GuestLanguageToggle />);

    expect(screen.getByRole('radio', { name: 'English' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Italiano' })).not.toBeChecked();
  });

  it('switches the language and remembers it on this device', async () => {
    const user = userEvent.setup();
    renderWithProviders(<GuestLanguageToggle />);

    await user.click(screen.getByRole('radio', { name: 'Italiano' }));

    expect(i18n.language).toBe('it');
    expect(localStorage.getItem(GUEST_LOCALE_STORAGE_KEY)).toBe('it');
    await i18n.changeLanguage('en');
  });
});
