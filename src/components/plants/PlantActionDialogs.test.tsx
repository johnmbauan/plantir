import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { buildPlant } from '@/test/builders/plant';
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
vi.mock('./PlantFormModal', () => ({ default: (props: Record<string, unknown>) => PlantFormModalMock(props) }));
vi.mock('./PlantDeleteModal', () => ({ default: (props: Record<string, unknown>) => PlantDeleteModalMock(props) }));
vi.mock('@/components/sensors/DeviceCalibrationWizard', () => ({ default: (props: Record<string, unknown>) => CalibrationWizardMock(props) }));
vi.mock('./SensorRestartHelpModal', () => ({ default: (props: Record<string, unknown>) => RestartHelpMock(props) }));

const plant = buildPlant({ id: 3, name: 'Limone' });

function renderDialogs(
  currentDialog: PlantDialog | null,
  lastDialogByKind: LastDialogByKind = {},
  extraProps: { onPlantDeleted?: () => void } = {},
) {
  const handlers = { onOpenDialog: vi.fn(), onClose: vi.fn(), onPlantsChanged: vi.fn() };
  const last = currentDialog ? { ...lastDialogByKind, [currentDialog.kind]: currentDialog } : lastDialogByKind;
  renderWithProviders(
    <PlantActionDialogs currentDialog={currentDialog} lastDialogByKind={last} {...handlers} {...extraProps} />,
  );
  return handlers;
}

function lastPropsOf(mock: typeof PlantFormModalMock) {
  return mock.mock.calls[mock.mock.calls.length - 1][0];
}

/**
 * Finds the last props of the plant form that adds a plant, or of the one that edits a plant.
 * Each render shows the form that adds first, then the form that edits.
 */
function lastPlantFormProps(purpose: 'add' | 'edit') {
  const [addingForm, editingForm] = PlantFormModalMock.mock.calls.slice(-2).map(([props]) => props);
  return purpose === 'add' ? addingForm : editingForm;
}

describe('PlantActionDialogs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    markOnboardingStepComplete.mockResolvedValue({ newlyCompleted: true, dismissed: false });
  });

  it('keeps every dialog closed when none is open', () => {
    renderDialogs(null);

    for (const mock of [PlantDeleteModalMock, CalibrationWizardMock, RestartHelpMock]) {
      expect(lastPropsOf(mock).opened).toBe(false);
    }
    expect(lastPlantFormProps('add').opened).toBe(false);
    expect(lastPlantFormProps('edit').opened).toBe(false);
  });

  it('adds a plant, and completes the first step of getting started', () => {
    const { onPlantsChanged, onClose } = renderDialogs({ kind: 'addPlant' });

    expect(lastPlantFormProps('add')).toEqual(expect.objectContaining({ opened: true, plant: null, onClose }));
    expect(lastPlantFormProps('edit').opened).toBe(false);
    (lastPlantFormProps('add').onSaved as () => void)();

    expect(onPlantsChanged).toHaveBeenCalledTimes(1);
    expect(markOnboardingStepComplete).toHaveBeenCalledWith('plants');
  });

  it('edits the plant it was opened for, then loads the plants again', () => {
    const { onPlantsChanged, onClose } = renderDialogs({ kind: 'editPlant', plant });

    expect(lastPlantFormProps('edit')).toEqual(expect.objectContaining({ opened: true, plant, onClose }));
    expect(lastPlantFormProps('add').opened).toBe(false);
    (lastPlantFormProps('edit').onSaved as () => void)();

    expect(onPlantsChanged).toHaveBeenCalledTimes(1);
    expect(markOnboardingStepComplete).not.toHaveBeenCalled();
  });

  it('asks to confirm deleting the plant being edited, in place of the form', () => {
    const { onOpenDialog } = renderDialogs({ kind: 'editPlant', plant });

    (lastPlantFormProps('edit').onDelete as () => void)();

    expect(onOpenDialog).toHaveBeenCalledWith({ kind: 'deletePlant', plant });
  });

  it('deletes a plant, then runs what the page asked for after a deletion', () => {
    const onPlantDeleted = vi.fn();
    const { onClose, onPlantsChanged } = renderDialogs({ kind: 'deletePlant', plant }, {}, { onPlantDeleted });

    expect(lastPropsOf(PlantDeleteModalMock)).toEqual(expect.objectContaining({ opened: true, plant, onClose }));
    (lastPropsOf(PlantDeleteModalMock).onDeleted as () => void)();

    expect(onPlantDeleted).toHaveBeenCalledTimes(1);
    expect(onPlantsChanged).not.toHaveBeenCalled();
  });

  it('loads the plants again after a deletion when the page asked for nothing else', () => {
    const { onPlantsChanged } = renderDialogs({ kind: 'deletePlant', plant });

    (lastPropsOf(PlantDeleteModalMock).onDeleted as () => void)();

    expect(onPlantsChanged).toHaveBeenCalledTimes(1);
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
