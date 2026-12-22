import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockFetchPlantStatusesByIds = vi.fn();
const mockRecordClientEvent = vi.fn();
const mockShowUnlockToasts = vi.fn();
const mockEvaluateAndToastUnlocks = vi.fn();

vi.mock('@/services/plantService', () => ({
  fetchPlantStatusesByIds: (...args: unknown[]) => mockFetchPlantStatusesByIds(...args),
}));

vi.mock('@/services/achievementService', () => ({
  recordClientEvent: (...args: unknown[]) => mockRecordClientEvent(...args),
  showUnlockToasts: (...args: unknown[]) => mockShowUnlockToasts(...args),
  evaluateAndToastUnlocks: (...args: unknown[]) => mockEvaluateAndToastUnlocks(...args),
}));

import '@/test/mocks/supabase';
import {
  resetSupabaseMocks,
  mockAuthenticatedUser,
  mockUnauthenticated,
  setupFromMocks,
  mockInvoke,
  mockFrom,
} from '@/test/mocks/supabase';
import {
  fetchSettings,
  fetchUnreadNotifications,
  autoResolveNotifications,
  getNotificationHref,
  markNotificationRead,
  markAllNotificationsRead,
  saveNotificationPreferences,
  saveTelegramChatId,
  createTelegramLink,
  sendTelegramTestMessage,
  updateWeatherLocation,
  snoozeNotification,
  unsnoozeNotification,
  reportWatering,
  fetchRecentSnoozes,
  lookupTelegramChat,
  type AppNotification,
} from './notificationService';
import type { PlantSnooze } from '@/types';

const wateringNotification: AppNotification = {
  id: 'n-1',
  type: 'watering',
  title: 'Water Monstera',
  body: 'Humidity is low',
  payload: { plantId: 1, plantName: 'Monstera', humidity: 10, imageUrl: null },
  created_at: '2026-07-06T08:00:00Z',
};

/** Returns the mock that received the row for the snooze table. */
function getSavedSnooze() {
  return (mockFrom.mock.results[0]?.value as { upsert: ReturnType<typeof vi.fn> }).upsert;
}

function getPauseHours({ snoozedAt, snoozedUntil }: PlantSnooze): number {
  return (new Date(snoozedUntil).getTime() - new Date(snoozedAt).getTime()) / 3_600_000;
}

describe('notificationService', () => {
  beforeEach(() => {
    resetSupabaseMocks();
    mockFetchPlantStatusesByIds.mockResolvedValue(new Map([[1, ['WATERING_NEEDED']]]));
    mockRecordClientEvent.mockReset();
    mockShowUnlockToasts.mockReset();
    mockEvaluateAndToastUnlocks.mockReset();
    mockRecordClientEvent.mockResolvedValue([]);
    mockEvaluateAndToastUnlocks.mockResolvedValue([]);
  });

  describe('fetchSettings', () => {
    it('throws when not authenticated', async () => {
      mockUnauthenticated();
      await expect(fetchSettings()).rejects.toThrow('Not authenticated');
    });

    it('returns notification settings', async () => {
      mockAuthenticatedUser();
      const settings = {
        id: 1,
        telegram_chat_id: '123',
        notification_hour: 9,
        notification_timezone: 'Europe/Rome',
        browser_notifications_enabled: true,
        email_notifications_enabled: false,
      };
      setupFromMocks({ notification_settings: { data: settings, error: null } });
      await expect(fetchSettings()).resolves.toEqual(settings);
    });
  });

  describe('fetchUnreadNotifications', () => {
    it('returns unread notifications', async () => {
      mockAuthenticatedUser();
      setupFromMocks({
        notifications: { data: [wateringNotification], error: null },
      });
      await expect(fetchUnreadNotifications()).resolves.toEqual([wateringNotification]);
    });

    it('returns unread notifications without waiting for auto-resolve', async () => {
      mockAuthenticatedUser();
      mockFetchPlantStatusesByIds.mockResolvedValue(new Map([[1, ['HEALTHY']]]));
      setupFromMocks({
        notifications: { data: [wateringNotification], error: null },
      });

      await expect(fetchUnreadNotifications()).resolves.toEqual([wateringNotification]);
      expect(mockFetchPlantStatusesByIds).not.toHaveBeenCalled();
    });
  });

  describe('autoResolveNotifications', () => {
    it('resolves watering notifications when plant is healthy again', async () => {
      mockAuthenticatedUser();
      mockFetchPlantStatusesByIds.mockResolvedValue(new Map([[1, ['HEALTHY']]]));
      setupFromMocks({
        notifications: { data: null, error: null },
      });

      await expect(autoResolveNotifications([wateringNotification])).resolves.toEqual([]);
      expect(mockFetchPlantStatusesByIds).toHaveBeenCalledWith([1]);
      expect(mockEvaluateAndToastUnlocks).toHaveBeenCalled();
    });

    it('resolves offline notifications when all plants are back online', async () => {
      mockAuthenticatedUser();
      const offlineNotification: AppNotification = {
        id: 'n-offline',
        type: 'offline',
        title: 'Plants offline',
        body: 'Monstera is offline',
        payload: { plants: [{ plantId: 2, plantName: 'Monstera', lastSeenAt: null }] },
        created_at: '2026-07-06T08:00:00Z',
      };
      mockFetchPlantStatusesByIds.mockResolvedValue(new Map([[2, ['HEALTHY']]]));
      setupFromMocks({
        notifications: { data: null, error: null },
      });

      await expect(autoResolveNotifications([offlineNotification])).resolves.toEqual([]);
      expect(mockFetchPlantStatusesByIds).toHaveBeenCalledWith([2]);
    });

    it('resolves offline notifications once the sensor is no longer assigned', async () => {
      mockAuthenticatedUser();
      const offlineNotification: AppNotification = {
        id: 'n-offline',
        type: 'offline',
        title: 'Plants offline',
        body: 'Monstera is offline',
        payload: { plants: [{ plantId: 2, plantName: 'Monstera', lastSeenAt: null }] },
        created_at: '2026-07-06T08:00:00Z',
      };
      mockFetchPlantStatusesByIds.mockResolvedValue(new Map([[2, ['NO_SENSOR']]]));
      setupFromMocks({
        notifications: { data: null, error: null },
      });

      await expect(autoResolveNotifications([offlineNotification])).resolves.toEqual([]);
    });

    it('keeps notifications that still need attention', async () => {
      mockAuthenticatedUser();
      mockFetchPlantStatusesByIds.mockResolvedValue(new Map([[1, ['WATERING_NEEDED']]]));

      await expect(autoResolveNotifications([wateringNotification])).resolves.toEqual([
        wateringNotification,
      ]);
      expect(mockEvaluateAndToastUnlocks).not.toHaveBeenCalled();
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

    it('records notification_settings_saved and shows unlock toasts after a successful save', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notification_settings: { data: null, error: null } });
      const unlocked = [{
        key: 'plant_texted_back',
        name: 'The Pothos Always Rings Twice',
        description: 'Save notification settings or connect Telegram.',
        garden_element: 'bell_flower',
        sort_order: 50,
        is_hidden: false,
      }];
      mockRecordClientEvent.mockResolvedValue(unlocked);

      await saveNotificationPreferences(preferences);

      expect(mockRecordClientEvent).toHaveBeenCalledWith('notification_settings_saved');
      expect(mockShowUnlockToasts).toHaveBeenCalledWith(unlocked);
    });

    it('does not record an achievement event when the database upsert fails', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notification_settings: { data: null, error: new Error('DB error') } });

      await expect(saveNotificationPreferences(preferences)).rejects.toThrow('DB error');

      expect(mockRecordClientEvent).not.toHaveBeenCalled();
    });

    it('still resolves when recording the achievement event fails', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notification_settings: { data: null, error: null } });
      mockRecordClientEvent.mockRejectedValue(new Error('Edge function failed'));
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      await expect(saveNotificationPreferences(preferences)).resolves.toBeUndefined();

      expect(mockShowUnlockToasts).not.toHaveBeenCalled();
      expect(errorSpy).toHaveBeenCalledWith(
        'Failed to record notification_settings_saved achievement event:',
        expect.any(Error),
      );
      errorSpy.mockRestore();
    });
  });

  describe('saveTelegramChatId', () => {
    it('saves the chat and records the achievement event', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notification_settings: { data: null, error: null } });
      mockRecordClientEvent.mockResolvedValue([]);

      await saveTelegramChatId('-100123');

      const chain = mockFrom.mock.results[0]?.value as { upsert: ReturnType<typeof vi.fn> };
      expect(chain.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ telegram_chat_id: '-100123' }),
        { onConflict: 'user_id' },
      );
      expect(mockRecordClientEvent).toHaveBeenCalledWith('notification_settings_saved');
    });

    it('clears the chat to disconnect, without an achievement event', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notification_settings: { data: null, error: null } });

      await saveTelegramChatId('');

      expect(mockRecordClientEvent).not.toHaveBeenCalled();
    });

    it('throws when the database refuses', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notification_settings: { data: null, error: new Error('DB error') } });

      await expect(saveTelegramChatId('42')).rejects.toThrow('DB error');
    });
  });

  describe('createTelegramLink', () => {
    it('returns the links the server made', async () => {
      const link = { chatUrl: 'https://t.me/Bot?start=abc', groupUrl: 'https://t.me/Bot?startgroup=abc', expiresAt: '2026-07-06T12:15:00Z' };
      mockInvoke.mockResolvedValue({ data: link, error: null });

      await expect(createTelegramLink()).resolves.toEqual(link);
      expect(mockInvoke).toHaveBeenCalledWith('telegram-connect', { body: { action: 'createLink' } });
    });

    it('throws when the server fails', async () => {
      mockInvoke.mockResolvedValue({ data: null, error: new Error('Edge function error') });

      await expect(createTelegramLink()).rejects.toThrow('Edge function error');
    });
  });

  describe('sendTelegramTestMessage', () => {
    it('asks the server to send the test message', async () => {
      mockInvoke.mockResolvedValue({ data: { sent: true }, error: null });

      await sendTelegramTestMessage();

      expect(mockInvoke).toHaveBeenCalledWith('telegram-connect', { body: { action: 'sendTest' } });
    });

    it('throws when the message could not be sent', async () => {
      mockInvoke.mockResolvedValue({ data: null, error: new Error('Edge function error') });

      await expect(sendTelegramTestMessage()).rejects.toThrow('Edge function error');
    });
  });

  describe('markAllNotificationsRead', () => {
    it('marks all unread notifications as read', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notifications: { data: null, error: null } });
      await expect(markAllNotificationsRead()).resolves.toBeUndefined();
    });
  });

  describe('getNotificationHref', () => {
    it('links watering alerts to the page of the plant', () => {
      expect(getNotificationHref(wateringNotification)).toBe('/plants/1');
    });

    it('links an offline alert about one plant to that plant, which says what to do', () => {
      const offline: AppNotification = {
        ...wateringNotification,
        id: 'n-2',
        type: 'offline',
        payload: { plants: [{ plantId: 1, plantName: 'Monstera', lastSeenAt: null }] },
      };
      expect(getNotificationHref(offline)).toBe('/plants/1');
    });

    it('links an offline alert about several plants to the offline plants', () => {
      const offline: AppNotification = {
        ...wateringNotification,
        id: 'n-3',
        type: 'offline',
        payload: {
          plants: [
            { plantId: 1, plantName: 'Monstera', lastSeenAt: null },
            { plantId: 2, plantName: 'Limone', lastSeenAt: null },
          ],
        },
      };
      expect(getNotificationHref(offline)).toBe('/plants?filter=OFFLINE');
    });

    it('links garden notices to the garden page', () => {
      const returned: AppNotification = {
        ...wateringNotification,
        id: 'n-returned',
        type: 'expedition_returned',
        payload: { expeditionId: 'e1', destinationId: 'moss_lane' } as AppNotification['payload'],
      };
      const bond: AppNotification = {
        ...wateringNotification,
        id: 'n-bond',
        type: 'bond_level',
        payload: { achievementKey: 'hello_my_name_is', bondLevel: 2 } as AppNotification['payload'],
      };
      const personal: AppNotification = {
        ...wateringNotification,
        id: 'n-personal',
        type: 'personal_expedition',
        payload: { achievementKey: 'hello_my_name_is' } as AppNotification['payload'],
      };
      expect(getNotificationHref(returned)).toBe('/garden');
      expect(getNotificationHref(bond)).toBe('/garden');
      expect(getNotificationHref(personal)).toBe('/garden');
    });

    it('links achievement notifications to the garden page', () => {
      const achievement: AppNotification = {
        ...wateringNotification,
        id: 'n-achievement',
        type: 'achievement',
        payload: { achievementKey: 'hello_my_name_is', garden_element: 'sprout' },
      };
      expect(getNotificationHref(achievement)).toBe('/garden');
    });

    it('links onboarding congratulations to the Plants page', () => {
      const onboarding: AppNotification = {
        ...wateringNotification,
        id: 'n-onboarding',
        type: 'onboardingCompleted',
        payload: { kind: 'complete' },
      };
      expect(getNotificationHref(onboarding)).toBe('/plants');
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

      expect(mockRecordClientEvent).not.toHaveBeenCalled();
      expect(mockShowUnlockToasts).not.toHaveBeenCalled();
      expect(mockEvaluateAndToastUnlocks).not.toHaveBeenCalled();
    });

    it('throws when the database update fails', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notification_settings: { data: null, error: new Error('DB error') } });
      await expect(updateWeatherLocation(48.8, 2.3)).rejects.toThrow('DB error');
    });
  });

  describe('snoozeNotification', () => {
    it('throws when not authenticated', async () => {
      mockUnauthenticated();
      await expect(snoozeNotification(1, 24)).rejects.toThrow('Not authenticated');
    });

    it.each([24, 48] as const)('pauses the reminder for %s hours', async (hours) => {
      mockAuthenticatedUser();
      setupFromMocks({ plant_notification_snooze: { data: null, error: null } });

      const snooze = await snoozeNotification(42, hours);

      expect(snooze.reason).toBe('later');
      expect(getPauseHours(snooze)).toBe(hours);
      expect(getSavedSnooze()).toHaveBeenCalledWith(
        {
          user_id: 'user-1',
          plant_id: 42,
          reason: 'later',
          snoozed_at: snooze.snoozedAt,
          snoozed_until: snooze.snoozedUntil,
        },
        { onConflict: 'user_id,plant_id' },
      );
    });

    it('throws when the database upsert fails', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ plant_notification_snooze: { data: null, error: new Error('DB error') } });
      await expect(snoozeNotification(1, 24)).rejects.toThrow('DB error');
    });
  });

  describe('reportWatering', () => {
    it('pauses the reminder and saves that the plant was watered', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ plant_notification_snooze: { data: null, error: null } });

      const snooze = await reportWatering(42, 8);

      expect(snooze.reason).toBe('watered');
      expect(getPauseHours(snooze)).toBe(8);
      expect(getSavedSnooze()).toHaveBeenCalledWith(
        expect.objectContaining({ plant_id: 42, reason: 'watered' }),
        { onConflict: 'user_id,plant_id' },
      );
    });

    it('throws when the database upsert fails', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ plant_notification_snooze: { data: null, error: new Error('DB error') } });
      await expect(reportWatering(1, 8)).rejects.toThrow('DB error');
    });
  });

  describe('unsnoozeNotification', () => {
    it('throws when not authenticated', async () => {
      mockUnauthenticated();
      await expect(unsnoozeNotification(1)).rejects.toThrow('Not authenticated');
    });

    it('deletes the snooze record for the given plant', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ plant_notification_snooze: { data: null, error: null } });
      await expect(unsnoozeNotification(42)).resolves.toBeUndefined();
    });

    it('throws when the database delete fails', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ plant_notification_snooze: { data: null, error: new Error('DB error') } });
      await expect(unsnoozeNotification(1)).rejects.toThrow('DB error');
    });
  });

  describe('fetchRecentSnoozes', () => {
    it('throws when not authenticated', async () => {
      mockUnauthenticated();
      await expect(fetchRecentSnoozes()).rejects.toThrow('Not authenticated');
    });

    it('returns why and until when each reminder is paused, by plant', async () => {
      mockAuthenticatedUser();
      setupFromMocks({
        plant_notification_snooze: {
          data: [
            {
              plant_id: 1,
              reason: 'later',
              snoozed_at: '2026-07-22T10:00:00.000Z',
              snoozed_until: '2026-07-23T10:00:00.000Z',
            },
            {
              plant_id: 7,
              reason: 'watered',
              snoozed_at: '2026-07-22T12:00:00.000Z',
              snoozed_until: '2026-07-22T20:00:00.000Z',
            },
          ],
          error: null,
        },
      });

      await expect(fetchRecentSnoozes()).resolves.toEqual(
        new Map([
          [1, {
            reason: 'later',
            snoozedAt: '2026-07-22T10:00:00.000Z',
            snoozedUntil: '2026-07-23T10:00:00.000Z',
          }],
          [7, {
            reason: 'watered',
            snoozedAt: '2026-07-22T12:00:00.000Z',
            snoozedUntil: '2026-07-22T20:00:00.000Z',
          }],
        ]),
      );
    });

    it('returns an empty map when no reminder was paused lately', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ plant_notification_snooze: { data: [], error: null } });
      await expect(fetchRecentSnoozes()).resolves.toEqual(new Map());
    });

    it('throws when the database query fails', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ plant_notification_snooze: { data: null, error: new Error('DB error') } });
      await expect(fetchRecentSnoozes()).rejects.toThrow('DB error');
    });
  });

  describe('lookupTelegramChat', () => {
    it('returns chat metadata from the edge function', async () => {
      mockInvoke.mockResolvedValue({
        data: { type: 'private', firstName: 'John', lastName: 'Doe', username: 'johndoe' },
        error: null,
      });

      await expect(lookupTelegramChat('123456789')).resolves.toEqual({
        type: 'private',
        firstName: 'John',
        lastName: 'Doe',
        username: 'johndoe',
      });
      expect(mockInvoke).toHaveBeenCalledWith('telegram-chat-lookup', {
        body: { chatId: '123456789' },
      });
    });

    it('throws the payload error code when invoke fails with a body', async () => {
      mockInvoke.mockResolvedValue({
        data: { error: 'chat_not_found' },
        error: new Error('Edge function error'),
      });

      await expect(lookupTelegramChat('999')).rejects.toMatchObject({
        message: 'chat_not_found',
        code: 'chat_not_found',
      });
    });

    it('throws unknown when invoke fails without a payload error', async () => {
      mockInvoke.mockResolvedValue({
        data: null,
        error: new Error('Network error'),
      });

      await expect(lookupTelegramChat('123')).rejects.toMatchObject({
        message: 'unknown',
        code: 'unknown',
      });
    });

    it('throws when the payload contains an error without an invoke error', async () => {
      mockInvoke.mockResolvedValue({
        data: { error: 'bot_not_in_chat' },
        error: null,
      });

      await expect(lookupTelegramChat('-1001')).rejects.toMatchObject({
        message: 'bot_not_in_chat',
        code: 'bot_not_in_chat',
      });
    });
  });

  describe('markNotificationRead', () => {
    it('updates the notification read timestamp', async () => {
      setupFromMocks({ notifications: { data: null, error: null } });
      await expect(markNotificationRead('n-1')).resolves.toBeUndefined();
    });
  });
});
