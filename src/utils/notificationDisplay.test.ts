import { afterEach, describe, it, expect, vi } from 'vitest';
import i18n from '@/i18n';
import type { AppNotification } from '@/services/notificationService';
import {
  formatNotificationCopy,
  formatNotificationSummary,
  getNotificationHref,
  isGardenNotificationType,
  isSanctuaryNotificationType,
} from '@/utils/notificationDisplay';

afterEach(async () => {
  await i18n.changeLanguage('en');
});

/** Holds a notification of one kind. */
type NotificationOf<Type extends AppNotification['type']> = Extract<AppNotification, { type: Type }>;

function wateringNotification(overrides: Partial<NotificationOf<'watering'>> = {}): NotificationOf<'watering'> {
  return {
    id: 'n-water',
    type: 'watering',
    title: 'stored title',
    body: 'stored body',
    payload: { plantId: 1, plantName: 'Monstera', humidity: 18, imageUrl: null },
    created_at: '2024-01-01T00:00:00Z',
    ...overrides,
  };
}

function offlineNotification(overrides: Partial<NotificationOf<'offline'>> = {}): NotificationOf<'offline'> {
  return {
    id: 'n-offline',
    type: 'offline',
    title: 'stored title',
    body: 'stored body',
    payload: {
      plants: [{ plantId: 1, plantName: 'Monstera', lastSeenAt: null }],
    },
    created_at: '2024-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('formatNotificationCopy', () => {
  describe('watering', () => {
    it('builds English watering copy from the payload', () => {
      expect(formatNotificationCopy(wateringNotification())).toEqual({
        title: 'Monstera needs water',
        body: 'Moisture reading: 18%',
      });
    });

    it('appends the rain note when rain is forecast', () => {
      expect(
        formatNotificationCopy(
          wateringNotification({
            payload: {
              plantId: 1,
              plantName: 'Monstera',
              humidity: 18,
              imageUrl: null,
              rain_forecasted: true,
            },
          }),
        ),
      ).toEqual({
        title: 'Monstera needs water',
        body: 'Moisture reading: 18%\nRain expected — watering may not be needed.',
      });
    });

    it('builds Italian watering copy after the language changes', async () => {
      await i18n.changeLanguage('it');

      expect(formatNotificationCopy(wateringNotification())).toEqual({
        title: "Monstera ha bisogno d'acqua",
        body: 'Umidità rilevata: 18%',
      });
    });
  });

  describe('offline', () => {
    it('builds a single-plant title and never-seen line', () => {
      expect(formatNotificationCopy(offlineNotification())).toEqual({
        title: 'Monstera is offline',
        body: "The following plants haven't sent data in too long:\n\n• Monstera (never seen)",
      });
    });

    it('builds a multi-plant title and last-reading line in the given timezone', () => {
      const lastSeenAt = '2024-01-01T12:00:00Z';
      const time = new Date(lastSeenAt).toLocaleString('en-US', { timeZone: 'UTC' });

      expect(
        formatNotificationCopy(
          offlineNotification({
            payload: {
              plants: [
                { plantId: 1, plantName: 'Monstera', lastSeenAt },
                { plantId: 2, plantName: 'Fern', lastSeenAt: null },
              ],
              notificationTimezone: 'UTC',
            },
          }),
        ),
      ).toEqual({
        title: '2 sensors offline',
        body:
          "The following plants haven't sent data in too long:\n\n"
          + `• Monstera (last reading ${time})\n`
          + '• Fern (never seen)',
      });
    });

    it('formats last-seen times with the Italian locale', async () => {
      await i18n.changeLanguage('it');
      const lastSeenAt = '2024-01-01T12:00:00Z';
      const time = new Date(lastSeenAt).toLocaleString('it-IT');

      const { title, body } = formatNotificationCopy(
        offlineNotification({
          payload: {
            plants: [{ plantId: 1, plantName: 'Monstera', lastSeenAt }],
          },
        }),
      );

      expect(title).toBe('Monstera è offline');
      expect(body).toBe(
        `Le seguenti piante non inviano dati da troppo tempo:\n\n• Monstera (ultima lettura ${time})`,
      );
    });
  });

  describe('achievement', () => {
    it('uses translated garden copy instead of the stored title and body', () => {
      expect(
        formatNotificationCopy({
          id: 'n-ach',
          type: 'achievement',
          title: 'Sprout Wars',
          body: 'Create your first plant.',
          payload: { achievementKey: 'hello_my_name_is', garden_element: 'sprout' },
          created_at: '2024-01-01T00:00:00Z',
        }),
      ).toEqual({
        title: 'First Plant',
        body: 'Create your first plant.',
      });
    });

    it('uses Italian garden copy after the language changes', async () => {
      await i18n.changeLanguage('it');

      expect(
        formatNotificationCopy({
          id: 'n-ach',
          type: 'achievement',
          title: 'Sprout Wars',
          body: 'Create your first plant.',
          payload: { achievementKey: 'hello_my_name_is', garden_element: 'sprout' },
          created_at: '2024-01-01T00:00:00Z',
        }),
      ).toEqual({
        title: 'Prima pianta',
        body: 'Aggiungi la tua prima pianta.',
      });
    });
  });

  describe('onboardingCompleted', () => {
    it('uses translated congratulations copy', () => {
      expect(
        formatNotificationCopy({
          id: 'n-onboard',
          type: 'onboardingCompleted',
          title: 'stored title',
          body: 'stored body',
          payload: { kind: 'complete' },
          created_at: '2024-01-01T00:00:00Z',
        }),
      ).toEqual({
        title: 'Congratulations',
        body: "You're ready to start taking care of your plants. Remember to assign the sensor to your plant (if not already done) and insert it next to the plant, all the way into the soil.",
      });
    });
  });

  describe('garden expedition notices', () => {
    it('formats an expedition return', () => {
      expect(
        formatNotificationCopy({
          id: 'n-ret',
          type: 'expedition_returned',
          title: 'stored',
          body: 'stored',
          payload: { expeditionId: 'e1', destinationId: 'moss_lane' },
          created_at: '2024-01-01T00:00:00Z',
        }),
      ).toEqual({
        title: 'Explorers returned',
        body: 'Your explorers returned with something unusual.',
      });
    });

    it('formats a bond level increase', () => {
      expect(
        formatNotificationCopy({
          id: 'n-bond',
          type: 'bond_level',
          title: 'stored',
          body: 'stored',
          payload: { achievementKey: 'hello_my_name_is', bondLevel: 2 },
          created_at: '2024-01-01T00:00:00Z',
        }),
      ).toEqual({
        title: 'Brin reached Familiar',
        body: 'A new memory is waiting in their profile.',
      });
    });

    it('formats garden notices without payload details', () => {
      expect(
        formatNotificationCopy({
          id: 'n-bond-empty',
          type: 'bond_level',
          title: 'stored',
          body: 'stored',
          payload: { kind: 'complete' },
          created_at: '2024-01-01T00:00:00Z',
        } as unknown as AppNotification).title,
      ).toBe(' reached ');
      expect(
        formatNotificationCopy({
          id: 'n-pers-empty',
          type: 'personal_expedition',
          title: 'stored',
          body: 'stored',
          payload: { kind: 'complete' },
          created_at: '2024-01-01T00:00:00Z',
        } as unknown as AppNotification).body,
      ).toBe(' is ready to lead a story of their own.');
    });

    it('formats a personal expedition notice', () => {
      expect(
        formatNotificationCopy({
          id: 'n-pers',
          type: 'personal_expedition',
          title: 'stored',
          body: 'stored',
          payload: { achievementKey: 'hello_my_name_is' },
          created_at: '2024-01-01T00:00:00Z',
        }),
      ).toEqual({
        title: 'A personal expedition is open',
        body: 'Brin is ready to lead a story of their own.',
      });
    });
  });

  it('returns the stored title and body when the payload does not match the type', () => {
    expect(
      formatNotificationCopy({
        id: 'n-odd',
        type: 'achievement',
        title: 'Stored title',
        body: 'Stored body',
        payload: { plantId: 1, plantName: 'Monstera', humidity: 10, imageUrl: null },
        created_at: '2024-01-01T00:00:00Z',
      } as unknown as AppNotification),
    ).toEqual({
      title: 'Stored title',
      body: 'Stored body',
    });
  });
});

describe('formatNotificationSummary', () => {
  it('names every plant when several sensors are offline', () => {
    expect(
      formatNotificationSummary(
        offlineNotification({
          payload: {
            plants: [
              { plantId: 1, plantName: 'Monstera', lastSeenAt: null },
              { plantId: 2, plantName: 'Fern', lastSeenAt: null },
            ],
          },
        }),
      ),
    ).toBe('Monstera, Fern');
  });

  it('says when a single offline sensor last reported', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2024-01-03T12:00:00Z'));

      expect(
        formatNotificationSummary(
          offlineNotification({
            payload: {
              plants: [{ plantId: 1, plantName: 'Monstera', lastSeenAt: '2024-01-01T12:00:00Z' }],
            },
          }),
        ),
      ).toBe('Last reading 2d ago');
    } finally {
      vi.useRealTimers();
    }
  });

  it('says when a single offline sensor has never reported', () => {
    expect(formatNotificationSummary(offlineNotification())).toBe('No reading received yet');
  });

  it('uses the first line of the body for other notifications', () => {
    expect(
      formatNotificationSummary(
        wateringNotification({
          payload: { plantId: 1, plantName: 'Monstera', humidity: 18, imageUrl: null, rain_forecasted: true },
        }),
      ),
    ).toBe('Moisture reading: 18%');
  });
});

describe('getNotificationHref', () => {
  const watering = wateringNotification();

  it('links watering alerts to the page of the plant', () => {
    expect(getNotificationHref(watering)).toBe('/plants/1');
  });

  it('links an offline alert about one plant to that plant, which says what to do', () => {
    const offline: AppNotification = {
      ...watering,
      id: 'n-2',
      type: 'offline',
      payload: { plants: [{ plantId: 1, plantName: 'Monstera', lastSeenAt: null }] },
    };
    expect(getNotificationHref(offline)).toBe('/plants/1');
  });

  it('links an offline alert about several plants to the offline plants', () => {
    const offline: AppNotification = {
      ...watering,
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
      ...watering,
      id: 'n-returned',
      type: 'expedition_returned',
      payload: { expeditionId: 'e1', destinationId: 'moss_lane' },
    };
    const bond: AppNotification = {
      ...watering,
      id: 'n-bond',
      type: 'bond_level',
      payload: { achievementKey: 'hello_my_name_is', bondLevel: 2 },
    };
    const personal: AppNotification = {
      ...watering,
      id: 'n-personal',
      type: 'personal_expedition',
      payload: { achievementKey: 'hello_my_name_is' },
    };
    expect(getNotificationHref(returned)).toBe('/garden');
    expect(getNotificationHref(bond)).toBe('/garden');
    expect(getNotificationHref(personal)).toBe('/garden');
  });

  it('links achievement notifications to the garden page', () => {
    const achievement: AppNotification = {
      ...watering,
      id: 'n-achievement',
      type: 'achievement',
      payload: { achievementKey: 'hello_my_name_is', garden_element: 'sprout' },
    };
    expect(getNotificationHref(achievement)).toBe('/garden');
  });

  it('links onboarding congratulations to the Plants page', () => {
    const onboarding: AppNotification = {
      ...watering,
      id: 'n-onboarding',
      type: 'onboardingCompleted',
      payload: { kind: 'complete' },
    };
    expect(getNotificationHref(onboarding)).toBe('/plants');
  });
});

describe('isGardenNotificationType', () => {
  it.each(['achievement', 'expedition_returned', 'bond_level', 'personal_expedition'] as const)(
    'counts %s as Garden news',
    (type) => {
      expect(isGardenNotificationType(type)).toBe(true);
    },
  );

  it.each(['watering', 'offline', 'onboardingCompleted'] as const)('does not count %s as Garden news', (type) => {
    expect(isGardenNotificationType(type)).toBe(false);
  });
});

describe('isSanctuaryNotificationType', () => {
  it.each(['expedition_returned', 'bond_level', 'personal_expedition'] as const)(
    'counts %s as sanctuary news',
    (type) => {
      expect(isSanctuaryNotificationType(type)).toBe(true);
    },
  );

  it('does not count a badge, which its own action already shows', () => {
    expect(isSanctuaryNotificationType('achievement')).toBe(false);
  });
});
