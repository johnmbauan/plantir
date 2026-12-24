import { describe, it, expect } from 'vitest';
import { MADE_UP_USER } from './madeUpAccount.mjs';
import { SESSION_STORAGE_KEY, buildForecast, buildSession, createTextHelper, readTranslations } from './run.mjs';

describe('createTextHelper', () => {
  const translations = readTranslations();

  it('gives the text of a key in the language asked for, with its values filled in', () => {
    expect(createTextHelper(translations, 'en')('plantPage.calibrateAria', { name: 'Basilico' })).toBe('Calibrate the sensor of Basilico');
    expect(createTextHelper(translations, 'it')('common.next')).toBe('Avanti');
  });

  it('fails for a key the app does not have, so a renamed text stops the check', () => {
    expect(() => createTextHelper(translations, 'en')('plantPage.noSuchText')).toThrow('no en text for plantPage.noSuchText');
  });
});

describe('buildSession', () => {
  it('signs in the made-up person under the key Supabase uses for the made-up address', () => {
    const session = buildSession();
    const tokenBody = JSON.parse(Buffer.from(session.access_token.split('.')[1], 'base64url').toString());

    expect(SESSION_STORAGE_KEY).toBe('sb-made-up-supabase-auth-token');
    expect(session.user).toEqual(MADE_UP_USER);
    expect(tokenBody.sub).toBe(MADE_UP_USER.id);
    expect(session.expires_at * 1000).toBeGreaterThan(Date.now());
  });
});

describe('buildForecast', () => {
  it('starts the forecast today, in local dates, for three days', () => {
    const today = new Date();
    const localToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const { daily } = buildForecast();

    expect(daily.time).toHaveLength(3);
    expect(daily.time[0]).toBe(localToday);
    expect(daily.temperature_2m_max).toHaveLength(3);
  });
});
