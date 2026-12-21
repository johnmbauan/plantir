import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { buildPlant } from '@/test/builders/plant';
import PlantActionDialogs from './PlantActionDialogs';
import type { LastDialogByKind, PlantDialog } from './usePlantDialog';

const markOnboardingStepComplete = vi.fn();
const AddPlantModalMock = vi.fn<(props: Record<string, unknown>) => null>(() => null);
const CalibrationWizardMock = vi.fn<(props: Record<string, unknown>) => null>(() => null);
const RestartHelpMock = vi.fn<(props: Record<string, unknown>) => null>(() => null);

vi.mock('@/services/onboardingService', () => ({
  markOnboardingStepComplete: (...args: unknown[]) => markOnboardingStepComplete(...args),
}));
vi.mock('@/components/AddPlantModal', () => ({ default: (props: Record<string, unknown>) => AddPlantModalMock(props) }));
vi.mock('@/components/DeviceCalibrationWizard', () => ({ default: (props: Record<string, unknown>) => CalibrationWizardMock(props) }));
vi.mock('@/components/SensorRestartHelpModal', () => ({ default: (props: Record<string, unknown>) => RestartHelpMock(props) }));

const plant = buildPlant({ id: 3, name: 'Limone' });

function renderDialogs(currentDialog: PlantDialog | null, lastDialogByKind: LastDialogByKind = {}) {
  const handlers = { onClose: vi.fn(), onPlantsChanged: vi.fn() };
  const last = currentDialog ? { ...lastDialogByKind, [currentDialog.kind]: currentDialog } : lastDialogByKind;
  renderWithProviders(<PlantActionDialogs currentDialog={currentDialog} lastDialogByKind={last} {...handlers} />);
  return handlers;
}

function lastPropsOf(mock: typeof AddPlantModalMock) {
  return mock.mock.calls[mock.mock.calls.length - 1][0];
}

describe('PlantActionDialogs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    markOnboardingStepComplete.mockResolvedValue({ newlyCompleted: true, dismissed: false });
  });

  it('keeps every dialog closed when none is open', () => {
    renderDialogs(null);

    for (const mock of [AddPlantModalMock, CalibrationWizardMock, RestartHelpMock]) {
      expect(lastPropsOf(mock).opened).toBe(false);
    }
  });

  it('adds a plant, and completes the first step of getting started', () => {
    const { onPlantsChanged, onClose } = renderDialogs({ kind: 'addPlant' });

    expect(lastPropsOf(AddPlantModalMock)).toEqual(expect.objectContaining({ opened: true, onClose }));
    (lastPropsOf(AddPlantModalMock).onAdded as () => void)();

    expect(onPlantsChanged).toHaveBeenCalledTimes(1);
    expect(markOnboardingStepComplete).toHaveBeenCalledWith('plants');
  });

  it('calibrates a sensor, then loads the plants again', () => {
    const { onPlantsChanged, onClose } = renderDialogs({ kind: 'calibrateSensor', deviceId: 9 });

    expect(lastPropsOf(CalibrationWizardMock)).toEqual(expect.objectContaining({ opened: true, deviceId: 9, onClose }));
    (lastPropsOf(CalibrationWizardMock).onCalibrated as () => void)();

    expect(onPlantsChanged).toHaveBeenCalledTimes(1);
  });

  it('explains how to wake the sensor of a silent plant, and keeps showing it while the dialog closes', () => {
    const { onClose } = renderDialogs({ kind: 'restartSensor', plant });
    expect(lastPropsOf(RestartHelpMock)).toEqual(expect.objectContaining({ opened: true, plant, onClose }));

    renderDialogs(null, { restartSensor: { kind: 'restartSensor', plant } });
    expect(lastPropsOf(RestartHelpMock)).toEqual(expect.objectContaining({ opened: false, plant }));
  });
});
