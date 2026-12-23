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

    act(() => result.current.openDialog({ kind: 'addPlant' }));
    act(() => result.current.openDialog({ kind: 'restartSensor', plant }));

    expect(result.current.currentDialog).toEqual({ kind: 'restartSensor', plant });
  });

  it('remembers what each dialog was about after it closes or another opens', () => {
    const plant = buildPlant();
    const { result } = renderHook(() => usePlantDialog());

    act(() => result.current.openDialog({ kind: 'restartSensor', plant }));
    act(() => result.current.openDialog({ kind: 'calibrateSensor', deviceId: 4 }));
    act(() => result.current.closeDialog());

    expect(result.current.currentDialog).toBeNull();
    expect(result.current.lastDialogByKind).toEqual({
      restartSensor: { kind: 'restartSensor', plant },
      calibrateSensor: { kind: 'calibrateSensor', deviceId: 4 },
    });
  });
});
