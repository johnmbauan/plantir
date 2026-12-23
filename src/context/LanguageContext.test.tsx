import '@/test/mocks/supabase';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import type { ReactNode } from 'react';
import i18n from '@/i18n';
import { readGuestLocale, writeGuestLocale } from '@/i18n/guestLocale';
import type { NotificationSettings } from '@/services/userSettingsService';
import { LanguageProvider, useLanguage } from './LanguageContext';

vi.mock('@/services/userSettingsService', () => ({
  fetchSettings: vi.fn(),
  updateLocale: vi.fn(),
}));

import { fetchSettings, updateLocale } from '@/services/userSettingsService';

const mockFetchSettings = vi.mocked(fetchSettings);
const mockUpdateLocale = vi.mocked(updateLocale);

function buildSettings(locale: string): NotificationSettings {
  return {
    id: 1,
    telegram_chat_id: '',
    notification_hour: 8,
    notification_timezone: 'UTC',
    browser_notifications_enabled: false,
    email_notifications_enabled: false,
    expedition_notifications_enabled: false,
    locale,
  };
}

function wrapper({ children }: { children: ReactNode }) {
  return <LanguageProvider>{children}</LanguageProvider>;
}

describe('LanguageContext', () => {
  beforeEach(() => {
    mockFetchSettings.mockReset();
    mockUpdateLocale.mockReset();
    mockUpdateLocale.mockResolvedValue(undefined);
    localStorage.clear();
  });

  it('applies the saved locale fetched from settings', async () => {
    mockFetchSettings.mockResolvedValue(buildSettings('en'));

    const { result } = renderHook(() => useLanguage(), { wrapper });

    await waitFor(() => expect(result.current.locale).toBe('en'));
    expect(i18n.language).toBe('en');
  });

  it('applies Italian when the saved locale is "it"', async () => {
    mockFetchSettings.mockResolvedValue(buildSettings('it'));

    const { result } = renderHook(() => useLanguage(), { wrapper });

    await waitFor(() => expect(result.current.locale).toBe('it'));
    expect(i18n.language).toBe('it');

    // Restore for other tests
    await act(async () => { await i18n.changeLanguage('en'); });
  });

  it('starts in the language last used on this device, before the settings load', () => {
    writeGuestLocale('it');
    mockFetchSettings.mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useLanguage(), { wrapper });

    expect(result.current.locale).toBe('it');
  });

  it('remembers the saved locale on this device for the next visit', async () => {
    writeGuestLocale('en');
    mockFetchSettings.mockResolvedValue(buildSettings('it'));

    renderHook(() => useLanguage(), { wrapper });

    await waitFor(() => expect(readGuestLocale()).toBe('it'));

    // Restore for other tests
    await act(async () => { await i18n.changeLanguage('en'); });
  });

  it.each([
    ['the settings cannot be loaded', () => mockFetchSettings.mockRejectedValue(new Error('network error'))],
    ['the account has no settings yet', () => mockFetchSettings.mockResolvedValue(null)],
  ])('keeps the starting language when %s', async (_description, arrangeSettings) => {
    arrangeSettings();

    const { result } = renderHook(() => useLanguage(), { wrapper });

    await waitFor(() => expect(mockFetchSettings).toHaveBeenCalled());
    expect(result.current.locale).toBe('en');
    expect(i18n.language).toBe('en');
  });

  it('setLocale updates the locale in state and persists via updateLocale', async () => {
    mockFetchSettings.mockResolvedValue(buildSettings('en'));
    mockUpdateLocale.mockResolvedValue(undefined);

    const { result } = renderHook(() => useLanguage(), { wrapper });
    await waitFor(() => expect(result.current.locale).toBe('en'));

    act(() => {
      void result.current.setLocale('it');
    });

    await waitFor(() => expect(result.current.locale).toBe('it'));
    await waitFor(() => expect(mockUpdateLocale).toHaveBeenCalledWith('it'));
    expect(readGuestLocale()).toBe('it');
    // Loading the settings again here could bring back the old language before the new one is saved.
    expect(mockFetchSettings).toHaveBeenCalledTimes(1);

    // Restore
    await act(async () => { await i18n.changeLanguage('en'); });
  });

  it('useLanguage throws when used outside LanguageProvider', () => {
    expect(() => renderHook(() => useLanguage())).toThrow(
      'useLanguage must be used inside LanguageProvider',
    );
  });
});
