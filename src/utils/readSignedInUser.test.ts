import '@/test/mocks/supabase';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  mockAuthenticatedUser,
  mockUnauthenticated,
  mockGetSession,
  resetSupabaseMocks,
} from '@/test/mocks/supabase';
import { readSessionUser, readSignedInUser } from './readSignedInUser';

describe('readSignedInUser', () => {
  beforeEach(() => {
    resetSupabaseMocks();
  });

  it('returns the session user when authenticated', async () => {
    const user = mockAuthenticatedUser({ id: 'u-42' });
    await expect(readSignedInUser()).resolves.toEqual(user);
    expect(mockGetSession).toHaveBeenCalledOnce();
  });

  it('throws when there is no session', async () => {
    mockUnauthenticated();
    await expect(readSignedInUser()).rejects.toThrow('Not authenticated');
  });
});

describe('readSessionUser', () => {
  beforeEach(() => {
    resetSupabaseMocks();
  });

  it('returns the session user when authenticated', async () => {
    const user = mockAuthenticatedUser({ id: 'u-7' });
    await expect(readSessionUser()).resolves.toEqual(user);
  });

  it('returns null when there is no session', async () => {
    mockUnauthenticated();
    await expect(readSessionUser()).resolves.toBeNull();
  });
});
