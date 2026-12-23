import { afterEach, describe, it, expect } from 'vitest';
import i18n from '@/i18n';
import en from '@/i18n/locales/en.json';
import italian from '@/i18n/locales/it.json';
import { getAchievementCopy, getCreatureName } from '@/utils/achievementDisplay';

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('getAchievementCopy', () => {
  it('returns English catalog copy for a known achievement', () => {
    expect(getAchievementCopy('hello_my_name_is')).toEqual({
      name: 'First Plant',
      description: 'Create your first plant.',
    });
  });

  it('returns Italian catalog copy after the language changes', async () => {
    await i18n.changeLanguage('it');

    expect(getAchievementCopy('hello_my_name_is')).toEqual({
      name: 'Prima pianta',
      description: 'Aggiungi la tua prima pianta.',
    });
    expect(getAchievementCopy('back_from_the_mulch').name).toBe('Sensore di nuovo online');
    expect(getAchievementCopy('cloud_oracle').name).toBe('Meteo configurato');
    expect(getAchievementCopy('the_comeback_kid').name).toBe('Salvataggio in extremis');
    expect(getAchievementCopy('dirt_whisperer_initiate').name).toBe('Sensore calibrato');
  });

  it('uses fallback copy when the achievement key has no translation', () => {
    expect(
      getAchievementCopy('not_a_real_badge', {
        name: 'Catalog name',
        description: 'Catalog description.',
      }),
    ).toEqual({
      name: 'Catalog name',
      description: 'Catalog description.',
    });
  });

  it('falls back to the key and an empty description when no fallback is given', () => {
    expect(getAchievementCopy('not_a_real_badge')).toEqual({
      name: 'not_a_real_badge',
      description: '',
    });
  });

  it('keeps English and Italian achievement catalogs in sync', () => {
    const englishKeys = Object.keys(en.garden.achievements).sort();
    const italianKeys = Object.keys(italian.garden.achievements).sort();

    expect(italianKeys).toEqual(englishKeys);

    for (const key of englishKeys) {
      const englishEntry = en.garden.achievements[key as keyof typeof en.garden.achievements];
      const italianEntry = italian.garden.achievements[key as keyof typeof italian.garden.achievements];
      expect(englishEntry.name).not.toBe('');
      expect(englishEntry.description).not.toBe('');
      expect(italianEntry.name).not.toBe('');
      expect(italianEntry.description).not.toBe('');
    }
  });

});

describe('getCreatureName', () => {
  it('gets the name of a creature, or the fallback when it has none', () => {
    expect(getCreatureName(i18n.t, 'hello_my_name_is')).toBe('Brin');
    expect(getCreatureName(i18n.t, 'no_such_creature', 'Visitor')).toBe('Visitor');
  });
});
