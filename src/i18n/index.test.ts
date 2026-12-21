import { afterEach, describe, expect, it } from 'vitest';
import i18n from './index';

describe('i18n', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('keeps the page language in step with the chosen language', async () => {
    await i18n.changeLanguage('it');
    expect(document.documentElement).toHaveAttribute('lang', 'it');

    await i18n.changeLanguage('en');
    expect(document.documentElement).toHaveAttribute('lang', 'en');
  });
});
