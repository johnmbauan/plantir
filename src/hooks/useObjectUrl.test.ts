import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useObjectUrl } from './useObjectUrl';

describe('useObjectUrl', () => {
  let nextUrlNumber = 0;

  beforeEach(() => {
    nextUrlNumber = 0;
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:preview-${++nextUrlNumber}`);
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('gives no address without a file', () => {
    const { result } = renderHook(() => useObjectUrl(null));

    expect(result.current).toBeNull();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it('gives an address for the file and frees it when the file changes', () => {
    const first = new File(['a'], 'first.png');
    const second = new File(['b'], 'second.png');
    const { result, rerender } = renderHook(({ file }) => useObjectUrl(file), { initialProps: { file: first } });
    expect(result.current).toBe('blob:preview-1');

    rerender({ file: second });

    expect(result.current).toBe('blob:preview-2');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview-1');
  });

  it('frees the address when the component goes away', () => {
    const { unmount } = renderHook(() => useObjectUrl(new File(['a'], 'photo.png')));

    unmount();

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview-1');
  });
});
