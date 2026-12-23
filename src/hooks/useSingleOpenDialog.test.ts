import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSingleOpenDialog } from './useSingleOpenDialog';

type TestDialog = { kind: 'add' } | { kind: 'edit'; itemId: number } | { kind: 'delete'; itemId: number };

describe('useSingleOpenDialog', () => {
  it('starts with no dialog open', () => {
    const { result } = renderHook(() => useSingleOpenDialog<TestDialog>());

    expect(result.current.currentDialog).toBeNull();
    expect(result.current.lastDialogByKind).toEqual({});
  });

  it('starts with the dialog it is given open', () => {
    const { result } = renderHook(() => useSingleOpenDialog<TestDialog>({ kind: 'add' }));

    expect(result.current.currentDialog).toEqual({ kind: 'add' });
    expect(result.current.lastDialogByKind).toEqual({ add: { kind: 'add' } });
  });

  it('opens one dialog at a time', () => {
    const { result } = renderHook(() => useSingleOpenDialog<TestDialog>());

    act(() => result.current.openDialog({ kind: 'add' }));
    act(() => result.current.openDialog({ kind: 'edit', itemId: 3 }));

    expect(result.current.currentDialog).toEqual({ kind: 'edit', itemId: 3 });
  });

  it('remembers what each dialog was about after it closes or another opens', () => {
    const { result } = renderHook(() => useSingleOpenDialog<TestDialog>());

    act(() => result.current.openDialog({ kind: 'edit', itemId: 3 }));
    act(() => result.current.openDialog({ kind: 'delete', itemId: 4 }));
    act(() => result.current.closeDialog());

    expect(result.current.currentDialog).toBeNull();
    expect(result.current.lastDialogByKind).toEqual({
      edit: { kind: 'edit', itemId: 3 },
      delete: { kind: 'delete', itemId: 4 },
    });
  });
});
