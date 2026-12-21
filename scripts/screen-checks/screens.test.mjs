import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { SCREENS } from './screens.mjs';
import { createTextHelper, readTranslations } from './run.mjs';

const SCENARIOS = ['full', 'new', 'expeditionReady'];

describe('SCREENS', () => {
  it('names every screen once, so a problem points at one screen', () => {
    const names = SCREENS.map((screen) => screen.name);

    expect(new Set(names).size).toBe(names.length);
  });

  it('opens every screen at an address of the app, in a scenario the made-up account has', () => {
    for (const screen of SCREENS) {
      expect(screen.path.startsWith('/'), screen.name).toBe(true);
      expect(SCENARIOS, screen.name).toContain(screen.scenario ?? 'full');
    }
  });

  it('looks only for text the app has in both languages', () => {
    const source = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'screens.mjs'), 'utf8');
    const keys = [...source.matchAll(/text\('([\w.]+)'/g)].map((match) => match[1]);
    const translations = readTranslations();

    expect(keys.length).toBeGreaterThan(10);
    for (const language of ['en', 'it']) {
      const text = createTextHelper(translations, language);
      for (const key of keys) expect(() => text(key), `${language} ${key}`).not.toThrow();
    }
  });
});
