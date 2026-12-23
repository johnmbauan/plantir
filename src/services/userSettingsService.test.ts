import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockRecordClientEventAndToastUnlocks = vi.fn();

vi.mock('@/services/achievementService', () => ({
  recordClientEventAndToastUnlocks: (...args: unknown[]) => mockRecordClientEventAndToastUnlocks(...args),
}));

import '@/test/mocks/supabase';
import {
  resetSupabaseMocks,
  mockAuthenticatedUser,
  mockUnauthenticated,
  setupFromMocks,
  mockFrom,
} from '@/test/mocks/supabase';
import {
  fetchSettings,
  saveNotificationPreferences,
  updateLocale,
  updateWeatherLocation,
} from './userSettingsService';

describe('userSettingsService', () => {
  beforeEach(() => {
    resetSupabaseMocks();
    vi.clearAllMocks();
    mockRecordClientEventAndToastUnlocks.mockResolvedValue(undefined);
  });

  describe('fetchSettings', () => {
    it('throws when not authenticated', async () => {
      mockUnauthenticated();
      await expect(fetchSettings()).rejects.toThrow('Not authenticated');
    });

    it("returns the account's settings with the app's field names", async () => {
      mockAuthenticatedUser();
      const row = {
        id: 1,
        telegram_chat_id: '123',
        notification_hour: 9,
        notification_timezone: 'Europe/Rome',
        browser_notifications_enabled: true,
        email_notifications_enabled: false,
        expedition_notifications_enabled: true,
        locale: 'it',
        weather_lat: 41.89,
        weather_lng: null,
      };
      setupFromMocks({ notification_settings: { data: row, error: null } });
      await expect(fetchSettings()).resolves.toEqual({
        id: 1,
        telegramChatId: '123',
        notificationHour: 9,
        notificationTimezone: 'Europe/Rome',
        inAppEnabled: true,
        emailEnabled: false,
        expeditionEnabled: true,
        locale: 'it',
        weatherLat: 41.89,
        weatherLng: null,
      });
    });

    it('returns null when the account has no settings yet', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notification_settings: { data: null, error: null } });
      await expect(fetchSettings()).resolves.toBeNull();
    });
  });

  describe('saveNotificationPreferences', () => {
    const preferences = {
      notificationHour: 9,
      notificationTimezone: 'Europe/Rome',
      inAppEnabled: true,
      emailEnabled: true,
      expeditionEnabled: false,
    };

    it('saves the choices without touching the Telegram chat', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notification_settings: { data: null, error: null } });

      await saveNotificationPreferences(preferences);

      const chain = mockFrom.mock.results[0]?.value as { upsert: ReturnType<typeof vi.fn> };
      expect(chain.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          notification_hour: 9,
          notification_timezone: 'Europe/Rome',
          browser_notifications_enabled: true,
          email_notifications_enabled: true,
          expedition_notifications_enabled: false,
        }),
        { onConflict: 'user_id' },
      );
      expect(chain.upsert.mock.calls[0][0]).not.toHaveProperty('telegram_chat_id');
    });

    it('records notification_settings_saved after a successful save', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notification_settings: { data: null, error: null } });

      await saveNotificationPreferences(preferences);

      expect(mockRecordClientEventAndToastUnlocks).toHaveBeenCalledWith('notification_settings_saved');
    });

    it('does not record an achievement event when the database upsert fails', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notification_settings: { data: null, error: new Error('DB error') } });

      await expect(saveNotificationPreferences(preferences)).rejects.toThrow('DB error');

      expect(mockRecordClientEventAndToastUnlocks).not.toHaveBeenCalled();
    });
  });

  describe('updateLocale', () => {
    it('throws when not authenticated', async () => {
      mockUnauthenticated();
      await expect(updateLocale('en')).rejects.toThrow('Not authenticated');
    });

    it('saves the language for the signed-in account', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notification_settings: { data: null, error: null } });

      await updateLocale('en');

      const chain = mockFrom.mock.results[0]?.value as { update: ReturnType<typeof vi.fn> };
      expect(chain.update).toHaveBeenCalledWith(expect.objectContaining({ locale: 'en' }));
    });

    it('throws when the database update fails', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notification_settings: { data: null, error: new Error('DB error') } });
      await expect(updateLocale('it')).rejects.toThrow('DB error');
    });
  });

  describe('updateWeatherLocation', () => {
    it('throws when not authenticated', async () => {
      mockUnauthenticated();
      await expect(updateWeatherLocation(48.8, 2.3)).rejects.toThrow('Not authenticated');
    });

    it('updates weather location for the authenticated user', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notification_settings: { data: null, error: null } });
      await expect(updateWeatherLocation(48.8, 2.3)).resolves.toBeUndefined();
    });

    it('does not record notification_settings_saved when syncing weather location', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notification_settings: { data: null, error: null } });

      await updateWeatherLocation(48.8, 2.3);

      expect(mockRecordClientEventAndToastUnlocks).not.toHaveBeenCalled();
    });

    it('throws when the database update fails', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notification_settings: { data: null, error: new Error('DB error') } });
      await expect(updateWeatherLocation(48.8, 2.3)).rejects.toThrow('DB error');
    });
  });
});
