import '@/test/mocks/supabase';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  resetSupabaseMocks,
  mockAuthenticatedUser,
  mockUnauthenticated,
  mockStorageFrom,
} from '@/test/mocks/supabase';
import { deleteImageWithThumbnail, uploadImageWithThumbnail } from './imageStorageService';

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

beforeEach(() => {
  resetSupabaseMocks();
});

describe('imageStorageService', () => {
  it('uploads full and thumb variants and returns the full public URL', async () => {
    mockAuthenticatedUser();
    const upload = vi.fn().mockResolvedValue({ error: null });
    const getPublicUrl = vi.fn().mockReturnValue({
      data: {
        publicUrl:
          'https://x.supabase.co/storage/v1/object/public/plant-images/user-1/abc.jpg',
      },
    });
    mockStorageFrom.mockReturnValue({ upload, getPublicUrl });

    const file = new File(['x'], 'plant.png', { type: 'image/png' });
    await expect(uploadImageWithThumbnail('plant-images', file)).resolves.toBe(
      'https://x.supabase.co/storage/v1/object/public/plant-images/user-1/abc.jpg',
    );
    expect(upload).toHaveBeenCalledTimes(2);
    expect(upload.mock.calls[0][0]).toMatch(/\.jpg$/);
    expect(upload.mock.calls[1][0]).toMatch(/_thumb\.jpg$/);
  });

  it('throws when image upload fails', async () => {
    mockAuthenticatedUser();
    mockStorageFrom.mockReturnValue({
      upload: vi.fn().mockResolvedValue({ error: new Error('Upload failed') }),
      getPublicUrl: vi.fn(),
      remove: vi.fn(),
    });

    const file = new File(['x'], 'plant.jpg', { type: 'image/jpeg' });
    await expect(uploadImageWithThumbnail('plant-images', file)).rejects.toThrow('Upload failed');
  });

  it('rolls back the full object when thumb upload fails', async () => {
    mockAuthenticatedUser();
    const remove = vi.fn().mockResolvedValue({ error: null });
    const upload = vi
      .fn()
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: new Error('Thumb failed') });
    mockStorageFrom.mockReturnValue({ upload, getPublicUrl: vi.fn(), remove });

    const file = new File(['x'], 'plant.jpg', { type: 'image/jpeg' });
    await expect(uploadImageWithThumbnail('plant-images', file)).rejects.toThrow('Thumb failed');
    expect(remove).toHaveBeenCalledWith([expect.stringMatching(/\.jpg$/)]);
  });

  it('skips delete for non-storage URLs', async () => {
    mockAuthenticatedUser();
    await expect(deleteImageWithThumbnail('plant-images', 'https://example.com/img.jpg')).resolves.toBeUndefined();
  });

  it('skips delete when there is no public URL', async () => {
    mockAuthenticatedUser();
    await expect(deleteImageWithThumbnail('plant-images', null)).resolves.toBeUndefined();
  });

  it('skips delete when the session user is missing', async () => {
    mockUnauthenticated();
    const url = 'https://x.supabase.co/storage/v1/object/public/plant-images/user-1/abc.jpg';
    await expect(deleteImageWithThumbnail('plant-images', url)).resolves.toBeUndefined();
  });

  it('deletes full and thumb objects when URL matches bucket', async () => {
    mockAuthenticatedUser();
    const remove = vi.fn().mockResolvedValue({ error: null });
    mockStorageFrom.mockReturnValue({ remove });

    const url = 'https://x.supabase.co/storage/v1/object/public/plant-images/user-1/abc.jpg';
    await expect(deleteImageWithThumbnail('plant-images', url)).resolves.toBeUndefined();
    expect(remove).toHaveBeenCalledWith(['user-1/abc.jpg', 'user-1/abc_thumb.jpg']);
  });
});
