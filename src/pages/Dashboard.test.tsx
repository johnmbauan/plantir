import '@/test/mocks/supabase';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { renderWithProviders, screen, waitFor, within } from '@/test/render';
import { buildPlant } from '@/test/builders/plant';
import { buildSession } from '@/test/builders/session';
import { mockAuthenticatedUser, mockSession, resetSupabaseMocks } from '@/test/mocks/supabase';
import type { useDashboardPlants } from '@/pages/dashboard/useDashboardPlants';
import type { RainDay } from '@/utils/rainForecast';
import Dashboard from './Dashboard';

type DashboardPlants = ReturnType<typeof useDashboardPlants>;

const dashboardPlants = vi.hoisted(() => ({ current: undefined as unknown }));
const getRainDay = vi.hoisted(() => vi.fn());
const ensureForecast = vi.hoisted(() => vi.fn());
const weatherWidgetMock = vi.hoisted(() => vi.fn());

vi.mock('@/pages/dashboard/useDashboardPlants', () => ({
  useDashboardPlants: () => dashboardPlants.current,
}));

vi.mock('@/utils/rainForecast', () => ({ getRainDay }));

vi.mock('@/context/WeatherCityContext', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/context/WeatherCityContext')>()),
  useWeatherCity: () => ({ forecast: null, ensureForecast }),
}));

vi.mock('@/services/achievementService', () => ({
  recordDashboardVisit: vi.fn().mockResolvedValue([]),
  showUnlockToasts: vi.fn(),
}));

vi.mock('@/components/WeatherWidget', () => ({
  default: (props: { locationSetupPrompt?: boolean; onLocationSet?: () => void }) => {
    weatherWidgetMock(props);
    return (
      <div id="weather-widget">
        Weather widget
        <button type="button" onClick={props.onLocationSet}>
          Confirm location
        </button>
      </div>
    );
  },
}));

vi.mock('@/components/OnboardingChecklist', () => ({
  default: () => null,
}));

const monstera = buildPlant({ id: 1, name: 'Monstera', humidityPercent: 40 });
const ficus = buildPlant({ id: 2, name: 'Ficus', humidityPercent: 10, statuses: ['WATERING_NEEDED'] });

/** Sets what the page gets from its hook, and returns it so tests can look at the calls. */
function setupPlants(changes: Partial<DashboardPlants> = {}): DashboardPlants {
  const plants: DashboardPlants = {
    plants: [monstera, ficus],
    readingsByPlantId: new Map(),
    snoozesByPlantId: new Map(),
    loadedAt: Date.now(),
    previousMoistureByPlantId: new Map(),
    loadState: 'ready',
    refreshing: false,
    refresh: vi.fn().mockResolvedValue(undefined),
    markAsWatered: vi.fn().mockResolvedValue(undefined),
    remindLater: vi.fn().mockResolvedValue(undefined),
    undoReminderChange: vi.fn().mockResolvedValue(undefined),
    ...changes,
  };
  dashboardPlants.current = plants;
  return plants;
}

function buildManyPlants(count: number) {
  return Array.from({ length: count }, (_, i) => buildPlant({ id: i + 1, name: `Plant ${i + 1}` }));
}

describe('Dashboard', () => {
  beforeEach(() => {
    resetSupabaseMocks();
    mockAuthenticatedUser();
    mockSession(buildSession());
    vi.clearAllMocks();
    getRainDay.mockReturnValue(null satisfies RainDay | null);
    setupPlants();
  });

  it('sums up the day, and puts the plants on their shelves', () => {
    renderWithProviders(<Dashboard />);

    expect(screen.getByRole('heading', { level: 1, name: 'Ficus is thirsty today.' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Today' })).getByText('Ficus')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Fine for now' })).getByText('Monstera')).toBeInTheDocument();
  });

  it('passes on what the person did about a plant', async () => {
    const user = userEvent.setup();
    const { markAsWatered, remindLater } = setupPlants();
    renderWithProviders(<Dashboard />);

    await user.click(screen.getByRole('button', { name: 'I watered it: Ficus' }));
    expect(markAsWatered).toHaveBeenCalledWith(ficus);

    await user.click(screen.getByRole('button', { name: 'Remind me tomorrow: Ficus' }));
    expect(remindLater).toHaveBeenCalledWith(ficus, 24);
  });

  it('undoes a paused reminder', async () => {
    const user = userEvent.setup();
    const { undoReminderChange } = setupPlants({
      snoozesByPlantId: new Map([[2, {
        reason: 'later',
        snoozedAt: new Date().toISOString(),
        snoozedUntil: new Date(Date.now() + 24 * 3_600_000).toISOString(),
      }]]),
    });
    renderWithProviders(<Dashboard />);

    expect(screen.getByRole('heading', { name: 'Nothing else to water today.' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo: Ficus' }));

    expect(undoReminderChange).toHaveBeenCalledWith(ficus);
  });

  it('shows placeholders while loading', () => {
    setupPlants({ plants: [], loadState: 'loading' });
    renderWithProviders(<Dashboard />);

    expect(screen.getByTestId('dashboard-loading')).toBeInTheDocument();
    expect(screen.queryByText('No plants yet')).not.toBeInTheDocument();
  });

  it('leads to Plants Center when there are no plants', async () => {
    const user = userEvent.setup();
    setupPlants({ plants: [] });
    renderWithProviders(
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/plants-center" element={<p>Plants Center page</p>} />
      </Routes>,
    );

    expect(screen.getByRole('heading', { name: 'No plants yet' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add first plant' }));

    expect(screen.getByText('Plants Center page')).toBeInTheDocument();
  });

  it('offers to try again when loading failed, and does not claim there are no plants', async () => {
    const user = userEvent.setup();
    const { refresh } = setupPlants({ plants: [], loadState: 'failed' });
    renderWithProviders(<Dashboard />);

    expect(screen.queryByText('No plants yet')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('refreshes on request', async () => {
    const user = userEvent.setup();
    const { refresh } = setupPlants();
    renderWithProviders(<Dashboard />);

    await user.click(screen.getByRole('button', { name: 'Refresh dashboard' }));

    expect(refresh).toHaveBeenCalledTimes(1);
  });

  describe('search', () => {
    it('is only there with more than twelve plants', () => {
      setupPlants({ plants: buildManyPlants(12) });
      const { unmount } = renderWithProviders(<Dashboard />);
      expect(screen.queryByRole('button', { name: 'Search plants' })).not.toBeInTheDocument();
      unmount();

      setupPlants({ plants: buildManyPlants(13) });
      renderWithProviders(<Dashboard />);
      expect(screen.getByRole('button', { name: 'Search plants' })).toBeInTheDocument();
    });

    it('filters the shelves by name, and can be cleared when nothing matches', async () => {
      const user = userEvent.setup();
      setupPlants({ plants: buildManyPlants(13) });
      renderWithProviders(<Dashboard />);

      await user.type(screen.getByPlaceholderText('Search plants…'), 'plant 13');
      expect(screen.getByText('Plant 13')).toBeInTheDocument();
      expect(screen.queryByText('Plant 2')).not.toBeInTheDocument();

      await user.type(screen.getByPlaceholderText('Search plants…'), 'x');
      expect(screen.getByText('No plant matches “plant 13x”.')).toBeInTheDocument();

      const [clearButton] = screen.getAllByRole('button', { name: 'Clear search' }).slice(-1);
      await user.click(clearButton);
      expect(screen.getByText('Plant 2')).toBeInTheDocument();
    });
  });

  describe('weather', () => {
    it('stays away when all plants are indoors', () => {
      renderWithProviders(<Dashboard />);

      expect(screen.queryByText('Weather widget')).not.toBeInTheDocument();
      expect(ensureForecast).not.toHaveBeenCalled();
    });

    it('loads for an outdoor plant, and offers to wait for the rain', () => {
      getRainDay.mockReturnValue('tomorrow' satisfies RainDay);
      setupPlants({ plants: [{ ...ficus, is_outdoor: true }] });
      renderWithProviders(<Dashboard />);

      expect(ensureForecast).toHaveBeenCalled();
      expect(screen.getByText('Weather widget')).toBeInTheDocument();
      expect(screen.getByText('Rain is due tomorrow, so Ficus may not need you.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Wait for the rain: Ficus' })).toBeInTheDocument();
    });

    it('scrolls into view when setLocation param is present', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      try {
        const scrollIntoView = vi.fn();
        Element.prototype.scrollIntoView = scrollIntoView;

        renderWithProviders(<Dashboard />, { route: '/dashboard?setLocation=1' });
        expect(weatherWidgetMock).toHaveBeenCalledWith(expect.objectContaining({ locationSetupPrompt: true }));

        await vi.advanceTimersByTimeAsync(150);
        expect(scrollIntoView).toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });

    it('clears setLocation param after the location is set', async () => {
      const user = userEvent.setup();
      setupPlants({ plants: [{ ...ficus, is_outdoor: true }] });
      renderWithProviders(<Dashboard />, { route: '/dashboard?setLocation=1' });

      await user.click(screen.getByRole('button', { name: 'Confirm location' }));

      await waitFor(() => {
        expect(weatherWidgetMock).toHaveBeenLastCalledWith(expect.objectContaining({ locationSetupPrompt: false }));
      });
    });
  });

  it('highlights and scrolls to the plant of a notification, for a few seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const scrollIntoView = vi.fn();
      Element.prototype.scrollIntoView = scrollIntoView;

      renderWithProviders(<Dashboard />, { route: '/dashboard?highlightPlant=1' });
      const plant = screen.getAllByRole('listitem').find((item) => item.id === 'plant-row-1');

      await vi.advanceTimersByTimeAsync(150);
      expect(scrollIntoView).toHaveBeenCalled();
      expect(plant).toHaveClass('shelf-plant--highlighted');

      await vi.advanceTimersByTimeAsync(4000);
      await waitFor(() => expect(plant).not.toHaveClass('shelf-plant--highlighted'));
    } finally {
      vi.useRealTimers();
    }
  });

  it('opens and closes the details of a plant', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Dashboard />);

    await user.click(screen.getByRole('button', { name: 'Monstera' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
