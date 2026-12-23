import { describe, it, expect, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useAsyncData, type AsyncDataOptions } from './useAsyncData';

/** Creates a promise that the test settles by hand. */
function createDeferred<Value>() {
  let resolve!: (value: Value) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<Value>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

/** Renders the hook with a load function and options that the test can change. */
function renderAsyncData<Data>(load: () => Promise<Data>, options?: AsyncDataOptions) {
  return renderHook(
    ({ currentLoad, currentOptions }) => useAsyncData(currentLoad, currentOptions),
    { initialProps: { currentLoad: load, currentOptions: options } },
  );
}

describe('useAsyncData', () => {
  it('is loading until the first answer arrives, then ready with it', async () => {
    const answer = createDeferred<string>();
    const { result } = renderAsyncData(() => answer.promise);

    expect(result.current).toMatchObject({ data: undefined, status: 'loading', isLoading: true });

    await act(async () => answer.resolve('fern'));

    expect(result.current).toMatchObject({ data: 'fern', status: 'ready', isLoading: false, error: undefined });
  });

  it('fails with the error when the load fails', async () => {
    const error = new Error('offline');
    const { result } = renderAsyncData(() => Promise.reject(error));

    await waitFor(() => expect(result.current.status).toBe('failed'));
    expect(result.current).toMatchObject({ data: undefined, isLoading: false, error });
  });

  it('counts an answer of null as ready', async () => {
    const { result } = renderAsyncData(() => Promise.resolve(null));

    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.data).toBeNull();
  });

  it('loads again when the load function changes and ignores the older answer', async () => {
    const firstAnswer = createDeferred<string>();
    const secondAnswer = createDeferred<string>();
    const { result, rerender } = renderAsyncData(() => firstAnswer.promise);

    rerender({ currentLoad: () => secondAnswer.promise, currentOptions: undefined });
    await act(async () => firstAnswer.resolve('old plant'));

    expect(result.current).toMatchObject({ data: undefined, status: 'loading' });

    await act(async () => secondAnswer.resolve('new plant'));

    expect(result.current).toMatchObject({ data: 'new plant', status: 'ready' });
  });

  it('loads again when the reload key changes', async () => {
    const load = vi.fn().mockResolvedValueOnce('first').mockResolvedValueOnce('second');
    const { result, rerender } = renderAsyncData(load, { reloadKey: 'reading-1' });
    await waitFor(() => expect(result.current.data).toBe('first'));

    rerender({ currentLoad: load, currentOptions: { reloadKey: 'reading-2' } });

    await waitFor(() => expect(result.current.data).toBe('second'));
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('hides the older data while new data loads, unless asked to keep it', async () => {
    const secondAnswer = createDeferred<string>();
    const { result, rerender } = renderAsyncData(() => Promise.resolve('first'));
    await waitFor(() => expect(result.current.data).toBe('first'));

    rerender({ currentLoad: () => secondAnswer.promise, currentOptions: undefined });

    expect(result.current).toMatchObject({ data: undefined, status: 'loading', isLoading: true });
  });

  it('keeps the older data while new data loads and after it fails when asked to', async () => {
    const secondAnswer = createDeferred<string>();
    const options = { keepsDataWhileLoading: true };
    const { result, rerender } = renderAsyncData(() => Promise.resolve('first'), options);
    await waitFor(() => expect(result.current.data).toBe('first'));

    rerender({ currentLoad: () => secondAnswer.promise, currentOptions: options });

    expect(result.current).toMatchObject({ data: 'first', status: 'ready', isLoading: true });

    const error = new Error('offline');
    await act(async () => secondAnswer.reject(error));

    expect(result.current).toMatchObject({ data: 'first', status: 'ready', isLoading: false, error });
  });

  it('loads again on reload and settles the promise once that load has', async () => {
    const load = vi.fn().mockResolvedValueOnce('first').mockResolvedValueOnce('second');
    const { result } = renderAsyncData(load);
    await waitFor(() => expect(result.current.data).toBe('first'));

    let reloadDone!: Promise<void>;
    act(() => {
      reloadDone = result.current.reload();
    });
    await act(async () => {
      await reloadDone;
    });

    expect(load).toHaveBeenCalledTimes(2);
    expect(result.current).toMatchObject({ data: 'second', status: 'ready' });
  });

  it('does not load and holds no data while it is turned off', async () => {
    const load = vi.fn().mockResolvedValue('fern');
    const { result } = renderAsyncData(load, { isEnabled: false });

    await act(async () => {
      await result.current.reload();
    });

    expect(load).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ data: undefined, status: 'idle', isLoading: false });
  });

  it('replaces the data on screen with setData', async () => {
    const { result } = renderAsyncData(() => Promise.resolve(['fern']));
    await waitFor(() => expect(result.current.data).toEqual(['fern']));

    act(() => result.current.setData((current) => [...(current ?? []), 'basil']));

    expect(result.current).toMatchObject({ data: ['fern', 'basil'], status: 'ready', isLoading: false });
  });

  it('starts setData from nothing when the data on screen belongs to an older load', async () => {
    const secondAnswer = createDeferred<string[]>();
    const { result, rerender } = renderAsyncData(() => Promise.resolve(['fern']));
    await waitFor(() => expect(result.current.data).toEqual(['fern']));
    rerender({ currentLoad: () => secondAnswer.promise, currentOptions: undefined });

    act(() => result.current.setData((current) => [...(current ?? []), 'basil']));

    expect(result.current.data).toEqual(['basil']);
  });
});
