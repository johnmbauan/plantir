import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useSaveStatus } from './useSaveStatus';

describe('useSaveStatus', () => {
  it('starts with nothing saved', () => {
    const { result } = renderHook(() => useSaveStatus());
    expect(result.current.saveState).toBe('idle');
  });

  it('says saving while a save runs, then saved', async () => {
    const { result } = renderHook(() => useSaveStatus());
    let finishSave: () => void = () => {};
    const save = () => new Promise<void>((resolve) => { finishSave = resolve; });

    let saved: Promise<boolean> = Promise.resolve(false);
    act(() => {
      saved = result.current.runSave(save);
    });
    expect(result.current.saveState).toBe('saving');

    await act(async () => {
      finishSave();
      await saved;
    });
    expect(result.current.saveState).toBe('saved');
    await expect(saved).resolves.toBe(true);
  });

  it('says failed and logs when the save is refused', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = renderHook(() => useSaveStatus());

    let saved = true;
    await act(async () => {
      saved = await result.current.runSave(() => Promise.reject(new Error('offline')));
    });

    expect(result.current.saveState).toBe('failed');
    expect(saved).toBe(false);
    expect(errorSpy).toHaveBeenCalledWith('Failed to save settings:', expect.any(Error));
    errorSpy.mockRestore();
  });

  it('lets the latest save decide when saves overlap', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = renderHook(() => useSaveStatus());
    let refuseOlderSave: () => void = () => {};
    const olderSave = () => new Promise<void>((_, reject) => { refuseOlderSave = () => reject(new Error('late')); });

    let older: Promise<boolean> = Promise.resolve(true);
    act(() => {
      older = result.current.runSave(olderSave);
    });
    await act(async () => {
      await result.current.runSave(() => Promise.resolve());
    });
    await act(async () => {
      refuseOlderSave();
      await older;
    });

    expect(result.current.saveState).toBe('saved');
    vi.restoreAllMocks();
  });
});
