import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { buildPlant } from '@/test/builders/plant';
import { usePlantDialog } from './usePlantDialog';

describe('usePlantDialog', () => {
  it('starts with no dialog open', () => {
    const { result } = renderHook(() => usePlantDialog());

    expect(result.current.currentDialog).toBeNull();
    expect(result.current.lastDialogByKind).toEqual({});
  });

  it('opens one dialog at a time', () => {
    const plant = buildPlant();
    const { result } = renderHook(() => usePlantDialog());

    act(() => result.current.openDialog({ kind: 'plantForm', plant }));
    act(() => result.current.openDialog({ kind: 'deletePlant', plant }));

    expect(result.current.currentDialog).toEqual({ kind: 'deletePlant', plant });
  });

  it('remembers what each dialog was about after it closes or another opens', () => {
    const plant = buildPlant();
    const { result } = renderHook(() => usePlantDialog());

    act(() => result.current.openDialog({ kind: 'plantForm', plant }));
    act(() => result.current.openDialog({ kind: 'calibrateSensor', deviceId: 4 }));
    act(() => result.current.closeDialog());

    expect(result.current.currentDialog).toBeNull();
    expect(result.current.lastDialogByKind).toEqual({
      plantForm: { kind: 'plantForm', plant },
      calibrateSensor: { kind: 'calibrateSensor', deviceId: 4 },
    });
  });
});
