import { describe, it, expect } from 'vitest';
import i18n from '@/i18n';
import { getNewPasswordError } from './getNewPasswordError';

const t = i18n.t.bind(i18n);

describe('getNewPasswordError', () => {
  it('gives null when the password is strong enough and confirmed', () => {
    expect(getNewPasswordError('Secret123', 'Secret123', t)).toBeNull();
  });

  it('gives the requirements when the password is too weak', () => {
    expect(getNewPasswordError('secret', 'secret', t)).toBe(
      'Password must be at least 8 characters and include one uppercase letter and one number.',
    );
  });

  it('says the passwords do not match when the confirmation differs', () => {
    expect(getNewPasswordError('Secret123', 'Secret124', t)).toBe('Passwords do not match.');
  });

  it('gives the requirements in Italian to an Italian reader', () => {
    const italian = i18n.getFixedT('it');
    expect(getNewPasswordError('secret', 'secret', italian)).toBe(
      'La password deve contenere almeno 8 caratteri e includere almeno una lettera maiuscola e un numero.',
    );
  });
});
