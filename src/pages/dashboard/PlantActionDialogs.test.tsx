import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { buildPlant } from '@/test/builders/plant';
import type { EnrichedPlant } from '@/types';
import PlantActionDialogs from './PlantActionDialogs';
import type { LastDialogByKind, PlantDialog } from './usePlantDialog';

const markOnboardingStepComplete = vi.fn();
const PlantFormModalMock = vi.fn<(props: Record<string, unknown>) => null>(() => null);
const PlantDeleteModalMock = vi.fn<(props: Record<string, unknown>) => null>(() => null);
const CalibrationWizardMock = vi.fn<(props: Record<string, unknown>) => null>(() => null);
const RestartHelpMock = vi.fn<(props: Record<string, unknown>) => null>(() => null);

vi.mock('@/services/onboardingService', () => ({
  markOnboardingStepComplete: (...args: unknown[]) => markOnboardingStepComplete(...args),
}));
vi.mock('@/components/PlantFormModal', () => ({ default: (props: Record<string, unknown>) => PlantFormModalMock(props) }));
vi.mock('@/components/PlantDeleteModal', () => ({ default: (props: Record<string, unknown>) => PlantDeleteModalMock(props) }));
vi.mock('@/components/DeviceCalibrationWizard', () => ({ default: (props: Record<string, unknown>) => CalibrationWizardMock(props) }));
vi.mock('@/components/SensorRestartHelpModal', () => ({ default: (props: Record<string, unknown>) => RestartHelpMock(props) }));

const plant = buildPlant({ id: 3, name: 'Limone' });

function renderDialogs(currentDialog: PlantDialog | null, lastDialogByKind: LastDialogByKind = {}) {
  const handlers = { onOpenDialog: vi.fn(), onClose: vi.fn(), onPlantsChanged: vi.fn() };
  const last = currentDialog ? { ...lastDialogByKind, [currentDialog.kind]: currentDialog } : lastDialogByKind;
  renderWithProviders(<PlantActionDialogs currentDialog={currentDialog} lastDialogByKind={last} {...handlers} />);
  return handlers;
}

function lastPropsOf(mock: typeof PlantFormModalMock) {
  return mock.mock.calls[mock.mock.calls.length - 1][0];
}

describe('PlantActionDialogs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    markOnboardingStepComplete.mockResolvedValue({ newlyCompleted: true, dismissed: false });
  });

  it('keeps every dialog closed when none is open', () => {
    renderDialogs(null);

    for (const mock of [PlantFormModalMock, PlantDeleteModalMock, CalibrationWizardMock, RestartHelpMock]) {
      expect(lastPropsOf(mock).opened).toBe(false);
    }
  });

  it('adds a plant, and completes the first step of getting started', () => {
    const { onPlantsChanged } = renderDialogs({ kind: 'plantForm', plant: null });

    expect(lastPropsOf(PlantFormModalMock)).toEqual(expect.objectContaining({ opened: true, editingPlant: null }));
    (lastPropsOf(PlantFormModalMock).onSaved as () => void)();

    expect(onPlantsChanged).toHaveBeenCalledTimes(1);
    expect(markOnboardingStepComplete).toHaveBeenCalledWith('plants');
  });

  it('edits a plant without touching getting started', () => {
    const { onPlantsChanged } = renderDialogs({ kind: 'plantForm', plant });

    expect(lastPropsOf(PlantFormModalMock)).toEqual(expect.objectContaining({ opened: true, editingPlant: plant }));
    (lastPropsOf(PlantFormModalMock).onSaved as () => void)();

    expect(onPlantsChanged).toHaveBeenCalledTimes(1);
    expect(markOnboardingStepComplete).not.toHaveBeenCalled();
  });

  it('asks before deleting the plant that is being edited', () => {
    const { onOpenDialog } = renderDialogs({ kind: 'plantForm', plant });

    (lastPropsOf(PlantFormModalMock).onDelete as (plant: EnrichedPlant) => void)(plant);

    expect(onOpenDialog).toHaveBeenCalledWith({ kind: 'deletePlant', plant });
  });

  it('deletes a plant, and keeps the form showing it while the form closes', () => {
    const { onPlantsChanged } = renderDialogs({ kind: 'deletePlant', plant }, { plantForm: { kind: 'plantForm', plant } });

    expect(lastPropsOf(PlantDeleteModalMock)).toEqual(expect.objectContaining({ opened: true, plant }));
    expect(lastPropsOf(PlantFormModalMock)).toEqual(expect.objectContaining({ opened: false, editingPlant: plant }));
    (lastPropsOf(PlantDeleteModalMock).onDeleted as () => void)();

    expect(onPlantsChanged).toHaveBeenCalledTimes(1);
  });

  it('calibrates a sensor, then loads the plants again', () => {
    const { onPlantsChanged, onClose } = renderDialogs({ kind: 'calibrateSensor', deviceId: 9 });

    expect(lastPropsOf(CalibrationWizardMock)).toEqual(expect.objectContaining({ opened: true, deviceId: 9, onClose }));
    (lastPropsOf(CalibrationWizardMock).onCalibrated as () => void)();

    expect(onPlantsChanged).toHaveBeenCalledTimes(1);
  });

  it('explains how to wake the sensor of a silent plant', () => {
    const { onClose } = renderDialogs({ kind: 'restartSensor', plant });

    expect(lastPropsOf(RestartHelpMock)).toEqual(expect.objectContaining({ opened: true, plant, onClose }));
  });
});
