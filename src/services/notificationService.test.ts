import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockFetchPlantStatusesByIds = vi.fn();
const mockEvaluateAndToastUnlocks = vi.fn();
const mockRecordClientEventAndToastUnlocks = vi.fn();

vi.mock('@/services/plantService', () => ({
  fetchPlantStatusesByIds: (...args: unknown[]) => mockFetchPlantStatusesByIds(...args),
}));

vi.mock('@/services/achievementService', () => ({
  evaluateAndToastUnlocks: (...args: unknown[]) => mockEvaluateAndToastUnlocks(...args),
  recordClientEventAndToastUnlocks: (...args: unknown[]) => mockRecordClientEventAndToastUnlocks(...args),
}));

import '@/test/mocks/supabase';
import { resetSupabaseMocks, mockAuthenticatedUser, setupFromMocks } from '@/test/mocks/supabase';
import supabase from '@/supabase';
import {
  fetchUnreadNotifications,
  resolveSettledNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  subscribeToNotifications,
  type AppNotification,
} from './notificationService';

const wateringNotification: AppNotification = {
  id: 'n-1',
  type: 'watering',
  title: 'Water Monstera',
  body: 'Humidity is low',
  payload: { plantId: 1, plantName: 'Monstera', humidity: 10, imageUrl: null },
  created_at: '2026-07-06T08:00:00Z',
};

describe('notificationService', () => {
  beforeEach(() => {
    resetSupabaseMocks();
    vi.clearAllMocks();
    mockFetchPlantStatusesByIds.mockResolvedValue(new Map([[1, ['WATERING_NEEDED']]]));
    mockEvaluateAndToastUnlocks.mockResolvedValue([]);
    mockRecordClientEventAndToastUnlocks.mockResolvedValue(undefined);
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

  describe('resolveSettledNotifications', () => {
    it('resolves watering notifications when plant is healthy again', async () => {
      mockAuthenticatedUser();
      mockFetchPlantStatusesByIds.mockResolvedValue(new Map([[1, ['HEALTHY']]]));
      setupFromMocks({
        notifications: { data: null, error: null },
      });

      await expect(resolveSettledNotifications([wateringNotification])).resolves.toEqual([]);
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

      await expect(resolveSettledNotifications([offlineNotification])).resolves.toEqual([]);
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

      await expect(resolveSettledNotifications([offlineNotification])).resolves.toEqual([]);
    });

    it('keeps notifications that still need attention', async () => {
      mockAuthenticatedUser();
      mockFetchPlantStatusesByIds.mockResolvedValue(new Map([[1, ['WATERING_NEEDED']]]));

      await expect(resolveSettledNotifications([wateringNotification])).resolves.toEqual([
        wateringNotification,
      ]);
      expect(mockEvaluateAndToastUnlocks).not.toHaveBeenCalled();
    });

    it('throws when a settled alert cannot be marked resolved', async () => {
      mockAuthenticatedUser();
      mockFetchPlantStatusesByIds.mockResolvedValue(new Map([[1, ['HEALTHY']]]));
      setupFromMocks({ notifications: { data: null, error: new Error('update failed') } });

      await expect(resolveSettledNotifications([wateringNotification])).rejects.toThrow('update failed');
      expect(mockEvaluateAndToastUnlocks).not.toHaveBeenCalled();
    });

    it('gives an empty list without reading statuses when there is nothing to resolve', async () => {
      await expect(resolveSettledNotifications([])).resolves.toEqual([]);
      expect(mockFetchPlantStatusesByIds).not.toHaveBeenCalled();
    });
  });

  describe('markAllNotificationsRead', () => {
    it('marks all unread notifications as read', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notifications: { data: null, error: null } });
      await expect(markAllNotificationsRead()).resolves.toBeUndefined();
      expect(mockRecordClientEventAndToastUnlocks).toHaveBeenCalledWith('inbox_cleared');
    });

    it('throws without recording the event when the update fails', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notifications: { data: null, error: new Error('DB error') } });
      await expect(markAllNotificationsRead()).rejects.toThrow('DB error');
      expect(mockRecordClientEventAndToastUnlocks).not.toHaveBeenCalled();
    });
  });

  describe('markNotificationRead', () => {
    it('updates the notification read timestamp', async () => {
      setupFromMocks({ notifications: { data: null, error: null } });
      await expect(markNotificationRead('n-1')).resolves.toBeUndefined();
    });
  });

  describe('subscribeToNotifications', () => {
    /** Gives a fake channel, and ways to send it a broadcast or a status as the server would. */
    function captureChannel() {
      const channel = {
        on: vi.fn(),
        subscribe: vi.fn(),
      };
      channel.on.mockReturnValue(channel);
      channel.subscribe.mockReturnValue(channel);
      vi.mocked(supabase.channel).mockReturnValue(channel as never);
      return {
        channel,
        sendBroadcast: (payload: unknown) => (channel.on.mock.calls[0][2] as (message: { payload: unknown }) => void)({ payload }),
        sendStatus: (status: string) => (channel.subscribe.mock.calls[0][0] as (status: string) => void)(status),
      };
    }

    it("listens on the account's private channel, with the session token", () => {
      const { channel } = captureChannel();

      subscribeToNotifications('user-1', 'token-1', vi.fn(), vi.fn());

      expect(supabase.realtime.setAuth).toHaveBeenCalledWith('token-1');
      expect(supabase.channel).toHaveBeenCalledWith('user:user-1', { config: { private: true } });
      expect(channel.on).toHaveBeenCalledWith('broadcast', { event: 'notification_created' }, expect.any(Function));
    });

    it('passes on each broadcast notification, and ignores broadcasts without an id', () => {
      const { sendBroadcast } = captureChannel();
      const onNotification = vi.fn();
      subscribeToNotifications('user-1', 'token-1', onNotification, vi.fn());

      sendBroadcast(wateringNotification);
      sendBroadcast({});

      expect(onNotification).toHaveBeenCalledTimes(1);
      expect(onNotification).toHaveBeenCalledWith(wateringNotification);
    });

    it('reports whether the channel works', () => {
      const { sendStatus } = captureChannel();
      const onStatus = vi.fn();
      subscribeToNotifications('user-1', 'token-1', vi.fn(), onStatus);

      sendStatus('SUBSCRIBED');
      sendStatus('CHANNEL_ERROR');
      sendStatus('TIMED_OUT');
      sendStatus('CLOSED');

      expect(onStatus.mock.calls).toEqual([['connected'], ['unavailable'], ['unavailable']]);
    });

    it('removes the channel when the subscription ends', () => {
      const { channel } = captureChannel();
      const unsubscribe = subscribeToNotifications('user-1', 'token-1', vi.fn(), vi.fn());

      unsubscribe();

      expect(supabase.removeChannel).toHaveBeenCalledWith(channel);
    });
  });
});
