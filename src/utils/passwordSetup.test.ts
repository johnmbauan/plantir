import { afterEach, describe, it, expect } from 'vitest';
import { buildUser } from '@/test/builders/session';
import {
  captureInviteCallbackFromUrl,
  clearPendingPasswordSetup,
  markPendingPasswordSetup,
  needsPasswordSetup,
  isPasswordStrongEnough,
  getSignedInDestination,
} from './passwordSetup';

describe('needsPasswordSetup', () => {
  afterEach(() => {
    clearPendingPasswordSetup();
  });

  it('returns true when needs_password_setup metadata is true', () => {
    const user = buildUser({ user_metadata: { needs_password_setup: true } });
    expect(needsPasswordSetup(user)).toBe(true);
  });

  it('returns true when needs_password_setup metadata is the string "true"', () => {
    const user = buildUser({ user_metadata: { needs_password_setup: 'true' } });
    expect(needsPasswordSetup(user)).toBe(true);
  });

  it('returns true when invite callback flag is stored', () => {
    markPendingPasswordSetup();
    expect(needsPasswordSetup(buildUser())).toBe(true);
  });

  it('returns false when needs_password_setup metadata is false', () => {
    const user = buildUser({ user_metadata: { needs_password_setup: false } });
    expect(needsPasswordSetup(user)).toBe(false);
  });

  it('returns false when user is undefined', () => {
    expect(needsPasswordSetup(undefined)).toBe(false);
  });

  it('returns false when metadata is missing', () => {
    expect(needsPasswordSetup(buildUser())).toBe(false);
  });
});

describe('captureInviteCallbackFromUrl', () => {
  afterEach(() => {
    clearPendingPasswordSetup();
  });

  it('stores pending password setup for invite callback URLs', () => {
    expect(captureInviteCallbackFromUrl('https://plantir.green/#access_token=abc&type=invite')).toBe(true);
    expect(needsPasswordSetup(buildUser())).toBe(true);
  });

  it('stores pending password setup for invite query parameters', () => {
    expect(captureInviteCallbackFromUrl('https://plantir.green/?type=invite&code=abc')).toBe(true);
    expect(needsPasswordSetup(buildUser())).toBe(true);
  });

  it('ignores non-invite URLs', () => {
    expect(captureInviteCallbackFromUrl('https://plantir.green/')).toBe(false);
    expect(needsPasswordSetup(buildUser())).toBe(false);
  });
});

describe('isPasswordStrongEnough', () => {
  it('accepts a password that meets all requirements', () => {
    expect(isPasswordStrongEnough('Secret123')).toBe(true);
  });

  it('rejects passwords shorter than 8 characters', () => {
    expect(isPasswordStrongEnough('Secre1')).toBe(false);
  });

  it('rejects passwords without an uppercase letter', () => {
    expect(isPasswordStrongEnough('secret123')).toBe(false);
  });

  it('rejects passwords without a number', () => {
    expect(isPasswordStrongEnough('Secretpass')).toBe(false);
  });
});

describe('getSignedInDestination', () => {
  afterEach(() => {
    clearPendingPasswordSetup();
  });

  it('sends a person who has a password to their plants', () => {
    expect(getSignedInDestination(buildUser())).toBe('/plants');
  });

  it('sends an invited person to choose a password first', () => {
    expect(getSignedInDestination(buildUser({ user_metadata: { needs_password_setup: true } }))).toBe('/set-password');
  });
});
