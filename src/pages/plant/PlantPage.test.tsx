import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { renderWithProviders, screen } from '@/test/render';
import { buildPlant } from '@/test/builders/plant';
import type { usePlantsOverview } from '@/components/plants/usePlantsOverview';
import type { PlantDialog } from '@/components/plants/usePlantDialog';
import PlantPage from './PlantPage';

type PlantsOverview = ReturnType<typeof usePlantsOverview>;

const dashboardPlants = vi.hoisted(() => ({ current: undefined as unknown }));

vi.mock('@/components/plants/usePlantsOverview', () => ({
  usePlantsOverview: () => dashboardPlants.current,
}));

vi.mock('@/pages/plant/PlantHistorySection', () => ({
  default: ({ plant }: { plant: { name: string } }) => <p>History of {plant.name}</p>,
}));

vi.mock('@/components/plants/PlantActionDialogs', () => ({
  default: (props: { currentDialog: PlantDialog | null; onPlantsChanged: () => void; onPlantDeleted: () => void }) => (
    <div>
      <p>Open dialog: {describeDialog(props.currentDialog)}</p>
      <button type="button" onClick={props.onPlantsChanged}>Change plants</button>
      <button type="button" onClick={props.onPlantDeleted}>Delete the plant</button>
    </div>
  ),
}));

/** Describes the open dialog of the page in a few words, so tests can check it. */
function describeDialog(dialog: PlantDialog | null): string {
  if (dialog == null) return 'none';
  if (dialog.kind === 'calibrateSensor') return `calibrateSensor ${dialog.deviceId}`;
  if (dialog.kind === 'restartSensor' || dialog.kind === 'editPlant') return `${dialog.kind} ${dialog.plant.name}`;
  return dialog.kind;
}

const basilico = buildPlant({
  id: 4,
  name: 'Basilico',
  deviceId: 12,
  humidityPercent: 17,
  minHumidityThreshold: 28,
  statuses: ['WATERING_NEEDED'],
});

/** Sets what the page gets from its hook, and returns it so tests can look at the calls. */
function setupPlants(changes: Partial<PlantsOverview> = {}): PlantsOverview {
  const plants: PlantsOverview = {
    plants: [basilico],
    readingsByPlantId: new Map(),
    snoozesByPlantId: new Map(),
    calibrationDueByDeviceId: new Map(),
    loadState: 'ready',
    refreshing: false,
    refresh: vi.fn().mockResolvedValue(undefined),
    markAsWatered: vi.fn().mockResolvedValue(undefined),
    unsnooze: vi.fn().mockResolvedValue(undefined),
    ...changes,
  };
  dashboardPlants.current = plants;
  return plants;
}

function renderPage(route = '/plants/4') {
  return renderWithProviders(
    <Routes>
      <Route path="/plants" element={<p>Plants list</p>} />
      <Route path="/plants/:plantId" element={<PlantPage />} />
    </Routes>,
    { route },
  );
}

describe('PlantPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the plant, its moisture history, its care and its sensor', () => {
    setupPlants();

    renderPage();

    expect(screen.getByRole('link', { name: 'Plants' })).toHaveAttribute('href', '/plants');
    expect(screen.getByRole('heading', { level: 1, name: 'Basilico' })).toBeInTheDocument();
    expect(screen.getByText('History of Basilico')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Care' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Sensor' })).toBeInTheDocument();
  });

  it('leaves out the moisture history of a plant without a sensor', () => {
    setupPlants({ plants: [{ ...basilico, deviceId: null, statuses: ['NO_SENSOR'] }] });

    renderPage();

    expect(screen.queryByText('History of Basilico')).not.toBeInTheDocument();
  });

  it('reports a watering', async () => {
    const user = userEvent.setup();
    const { markAsWatered } = setupPlants();
    renderPage();

    await user.click(screen.getByRole('button', { name: 'I watered it: Basilico' }));

    expect(markAsWatered).toHaveBeenCalledWith(basilico);
  });

  it('opens the calibration of the sensor, and loads the plant again after a change', async () => {
    const user = userEvent.setup();
    const { refresh } = setupPlants({ calibrationDueByDeviceId: new Map([[12, 'never']]) });
    renderPage();

    await user.click(screen.getByRole('button', { name: 'Calibrate the sensor of Basilico' }));
    expect(screen.getByText('Open dialog: calibrateSensor 12')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Change plants' }));
    expect(refresh).toHaveBeenCalled();
  });

  it('shows how to wake up a sensor that went quiet', async () => {
    const user = userEvent.setup();
    setupPlants({ plants: [{ ...basilico, statuses: ['OFFLINE'] }] });
    renderPage();

    await user.click(screen.getByRole('button', { name: 'Show me how: Basilico' }));

    expect(screen.getByText('Open dialog: restartSensor Basilico')).toBeInTheDocument();
  });

  it('edits the plant in a dialog, from the Edit button or by choosing a species', async () => {
    const user = userEvent.setup();
    setupPlants({ plants: [{ ...basilico, species: null }] });
    renderPage();
    expect(screen.getByText('Open dialog: none')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByText('Open dialog: editPlant Basilico')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Choose a species' }));
    expect(screen.getByText('Open dialog: editPlant Basilico')).toBeInTheDocument();
  });

  it('shows the list of plants once the plant is deleted', async () => {
    const user = userEvent.setup();
    setupPlants();
    renderPage();

    await user.click(screen.getByRole('button', { name: 'Delete the plant' }));

    expect(screen.getByText('Plants list')).toBeInTheDocument();
  });

  it('shows a placeholder while the plant loads', () => {
    setupPlants({ plants: [], loadState: 'loading' });

    renderPage();

    expect(screen.getByRole('generic', { busy: true })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  });

  it('says the plant could not be loaded, and loads it again on request', async () => {
    const user = userEvent.setup();
    const { refresh } = setupPlants({ plants: [], loadState: 'failed' });
    renderPage();

    expect(screen.getByRole('heading', { name: 'This plant could not be loaded' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(refresh).toHaveBeenCalled();
  });

  it('says so when the plant is not in the list', () => {
    setupPlants();

    renderPage('/plants/99');

    expect(screen.getByRole('heading', { name: 'This plant is not in your list' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to your plants' })).toHaveAttribute('href', '/plants');
  });
});
