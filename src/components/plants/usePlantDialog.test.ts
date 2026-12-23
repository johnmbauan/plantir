import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { buildPlant } from '@/test/builders/plant';
import { usePlantDialog } from './usePlantDialog';

describe('usePlantDialog', () => {
  it('opens a plant dialog and remembers it after it closes', () => {
    const plant = buildPlant();
    const { result } = renderHook(() => usePlantDialog());

    act(() => result.current.openDialog({ kind: 'restartSensor', plant }));
    act(() => result.current.closeDialog());

    expect(result.current.currentDialog).toBeNull();
    expect(result.current.lastDialogByKind.restartSensor).toEqual({ kind: 'restartSensor', plant });
  });
});
