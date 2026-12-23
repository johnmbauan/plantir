import { describe, expect, it } from 'vitest';
import { TALENTS_BY_CREATURE } from '@domain/gardenCatalog';
import en from './locales/en.json';
import it_ from './locales/it.json';

type TranslationTree = { [key: string]: string | TranslationTree };

/** Lists every key of a translation file as a dotted path, such as "common.save". */
function listKeyPaths(tree: TranslationTree, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string' ? [`${prefix}${key}`] : listKeyPaths(value, `${prefix}${key}.`),
  );
}

describe('translation files', () => {
  it('give English and Italian the same keys', () => {
    expect(listKeyPaths(it_ as TranslationTree).sort()).toEqual(listKeyPaths(en as TranslationTree).sort());
  });
});

describe('garden creature translations', () => {
  it('hold a full entry in both languages for every creature in the shared catalogue', () => {
    const englishKeys = Object.keys(en.garden.creatures).sort();
    const italianKeys = Object.keys(it_.garden.creatures).sort();
    expect(italianKeys).toEqual(englishKeys);
    expect(englishKeys).toEqual(Object.keys(TALENTS_BY_CREATURE).sort());

    for (const key of englishKeys) {
      const englishEntry = en.garden.creatures[key as keyof typeof en.garden.creatures];
      const italianEntry = it_.garden.creatures[key as keyof typeof it_.garden.creatures];
      expect(englishEntry.name).not.toBe('');
      expect(englishEntry.intro).not.toBe('');
      expect(englishEntry.personality).not.toBe('');
      expect(italianEntry.name).not.toBe('');
      expect(Object.keys(englishEntry.memories)).toEqual(Object.keys(italianEntry.memories));
    }
  });
});
