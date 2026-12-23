import { describe, it, expect } from 'vitest';
import { getProfileInitials } from './getProfileInitials';

describe('getProfileInitials', () => {
  it('uses two initials from a multi-word nickname', () => {
    expect(getProfileInitials('Plant Fan', 'test@example.com')).toBe('PF');
  });

  it('uses first two letters for a single-word nickname', () => {
    expect(getProfileInitials('Green', 'test@example.com')).toBe('GR');
  });

  it('falls back to email when nickname is empty', () => {
    expect(getProfileInitials('', 'test@example.com')).toBe('TE');
    expect(getProfileInitials(null, 'test@example.com')).toBe('TE');
  });

  it('returns question mark when no nickname or email', () => {
    expect(getProfileInitials(null, undefined)).toBe('?');
  });
});
