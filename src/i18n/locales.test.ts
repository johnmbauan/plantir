import { describe, expect, it } from 'vitest';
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
