import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { buildDevice } from '@/test/builders/device';
import { useSensorDialog } from './useSensorDialog';

describe('useSensorDialog', () => {
  it('opens the dialog it starts with, and remembers the sensor of a dialog after it closes', () => {
    const device = buildDevice();
    const { result } = renderHook(() => useSensorDialog({ kind: 'setUpSensor' }));

    expect(result.current.currentDialog).toEqual({ kind: 'setUpSensor' });
    act(() => result.current.openDialog({ kind: 'deleteSensor', device }));
    act(() => result.current.closeDialog());

    expect(result.current.currentDialog).toBeNull();
    expect(result.current.lastDialogByKind.deleteSensor?.device).toBe(device);
  });
});
