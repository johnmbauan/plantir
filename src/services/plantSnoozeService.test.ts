import { describe, it, expect, beforeEach, vi } from 'vitest';
import '@/test/mocks/supabase';
import {
  resetSupabaseMocks,
  mockAuthenticatedUser,
  mockUnauthenticated,
  setupFromMocks,
  mockFrom,
} from '@/test/mocks/supabase';
import {
  fetchRecentSnoozes,
  reportWatering,
  snoozeNotification,
  unsnoozeNotification,
} from './plantSnoozeService';
import type { PlantSnooze } from '@/types';

/** Returns the mock that received the row for the snooze table. */
function getSavedSnooze() {
  return (mockFrom.mock.results[0]?.value as { upsert: ReturnType<typeof vi.fn> }).upsert;
}

/** Gets how many hours a snooze pauses the reminder for. */
function getPauseHours({ snoozedAt, snoozedUntil }: PlantSnooze): number {
  return (new Date(snoozedUntil).getTime() - new Date(snoozedAt).getTime()) / 3_600_000;
}

describe('plantSnoozeService', () => {
  beforeEach(() => {
    resetSupabaseMocks();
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
});
