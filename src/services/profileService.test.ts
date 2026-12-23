import '@/test/mocks/supabase';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  resetSupabaseMocks,
  mockAuthenticatedUser,
  mockUnauthenticated,
  setupFromMocks,
  mockStorageFrom,
} from '@/test/mocks/supabase';
import {
  fetchProfile,
  upsertProfile,
  uploadAvatar,
  deleteAvatar,
} from './profileService';

vi.mock('@/utils/imageVariants', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/utils/imageVariants')>();
  return {
    ...actual,
    prepareImageVariants: vi.fn(async () => ({
      full: new File(['full'], 'id.jpg', { type: 'image/jpeg' }),
      thumb: new File(['thumb'], 'id_thumb.jpg', { type: 'image/jpeg' }),
    })),
  };
});

describe('profileService', () => {
  beforeEach(() => {
    resetSupabaseMocks();
  });

  describe('fetchProfile', () => {
    it('throws when not authenticated', async () => {
      mockUnauthenticated();
      await expect(fetchProfile()).rejects.toThrow('Not authenticated');
    });

    it('returns profile data', async () => {
      mockAuthenticatedUser();
      setupFromMocks({
        profiles: {
          data: { nickname: 'GreenThumb', avatar_url: 'https://cdn/avatar.jpg' },
          error: null,
        },
      });

      await expect(fetchProfile()).resolves.toEqual({
        nickname: 'GreenThumb',
        avatarUrl: 'https://cdn/avatar.jpg',
      });
    });

    it('returns null when the account has no profile yet', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ profiles: { data: null, error: null } });

      await expect(fetchProfile()).resolves.toBeNull();
    });
  });

  describe('upsertProfile', () => {
    it('throws when not authenticated', async () => {
      mockUnauthenticated();
      await expect(upsertProfile('Nick', null)).rejects.toThrow('Not authenticated');
    });

    it('upserts profile for authenticated user', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ profiles: { data: null, error: null } });

      await expect(upsertProfile('Nick', 'https://cdn/avatar.jpg')).resolves.toBeUndefined();
    });
  });

  describe('avatar storage', () => {
    it('uploads the photo and its thumbnail to the avatar bucket', async () => {
      mockAuthenticatedUser();
      const upload = vi.fn().mockResolvedValue({ error: null });
      const getPublicUrl = vi.fn().mockReturnValue({ data: { publicUrl: 'https://x/avatars/user-1/abc.jpg' } });
      mockStorageFrom.mockReturnValue({ upload, getPublicUrl });

      await expect(uploadAvatar(new File(['x'], 'avatar.png'))).resolves.toBe('https://x/avatars/user-1/abc.jpg');
      expect(mockStorageFrom).toHaveBeenCalledWith('avatars');
    });

    it('deletes the photo and its thumbnail from the avatar bucket', async () => {
      mockAuthenticatedUser();
      const remove = vi.fn().mockResolvedValue({ error: null });
      mockStorageFrom.mockReturnValue({ remove });

      await deleteAvatar('https://x.supabase.co/storage/v1/object/public/avatars/user-1/abc.jpg');
      expect(mockStorageFrom).toHaveBeenCalledWith('avatars');
      expect(remove).toHaveBeenCalledWith(['user-1/abc.jpg', 'user-1/abc_thumb.jpg']);
    });
  });
});
