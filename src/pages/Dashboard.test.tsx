import '@/test/mocks/supabase';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { renderWithProviders, screen, waitFor } from '@/test/render';
import { buildPlant } from '@/test/builders/plant';
import { buildSession } from '@/test/builders/session';
import { mockAuthenticatedUser, mockSession, resetSupabaseMocks } from '@/test/mocks/supabase';
import type { useDashboardPlants } from '@/pages/dashboard/useDashboardPlants';
import Dashboard from './Dashboard';

type DashboardPlants = ReturnType<typeof useDashboardPlants>;

const dashboardPlants = vi.hoisted(() => ({ current: undefined as unknown }));
const weatherWidgetMock = vi.hoisted(() => vi.fn());

vi.mock('@/pages/dashboard/useDashboardPlants', () => ({
  useDashboardPlants: () => dashboardPlants.current,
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
        {props.onLocationSet && (
          <button type="button" onClick={props.onLocationSet}>
            Confirm location
          </button>
        )}
      </div>
    );
  },
}));

vi.mock('@/components/OnboardingChecklist', () => ({
  default: () => null,
}));

const monstera = buildPlant({ id: 1, name: 'Monstera', humidityPercent: 40 });
const ficus = buildPlant({ id: 2, name: 'Ficus', humidityPercent: 70, statuses: ['WATERING_NEEDED'] });

/** Sets what the page gets from its hook, and returns it so tests can look at the calls. */
function setupPlants(changes: Partial<DashboardPlants> = {}): DashboardPlants {
  const plants: DashboardPlants = {
    plants: [monstera, ficus],
    readingsByPlantId: new Map(),
    snoozesByPlantId: new Map(),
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

describe('Dashboard', () => {
  beforeEach(() => {
    resetSupabaseMocks();
    mockAuthenticatedUser();
    mockSession(buildSession());
    vi.clearAllMocks();
    weatherWidgetMock.mockClear();
    localStorage.clear();
    setupPlants();
  });

  it('renders plants after loading', async () => {
    renderWithProviders(<Dashboard />);

    await waitFor(() => {
      expect(screen.getByText('Monstera')).toBeInTheDocument();
      expect(screen.getByText('Ficus')).toBeInTheDocument();
    });
  });

  it('renders species label in leaderboard when available', async () => {
    setupPlants({ plants: [
      buildPlant({
        id: 1,
        name: 'Monstera',
        species: {
          id: 7,
          source: 'openplantbook',
          sourceSpeciesId: 'monstera_deliciosa',
          scientificName: 'Monstera deliciosa',
          displayName: 'Monstera deliciosa',
          imageUrl: null,
          minSoilMoisture: 35,
          maxSoilMoisture: 60,
          minTemperatureCelsius: 18,
          maxTemperatureCelsius: 30,
        },
      }),
    ] });

    renderWithProviders(<Dashboard />);

    await waitFor(() => {
      expect(screen.getByText('Monstera deliciosa')).toBeInTheDocument();
    });
  });

  it('filters plants by search query', async () => {
    const user = userEvent.setup();

    renderWithProviders(<Dashboard />);

    await waitFor(() => {
      expect(screen.getByText('Monstera')).toBeInTheDocument();
    });

    await user.type(screen.getByPlaceholderText('Search plants…'), 'Ficus');

    await waitFor(() => {
      expect(screen.queryByText('Monstera')).not.toBeInTheDocument();
      expect(screen.getByText('Ficus')).toBeInTheDocument();
    });
  });

  it('filters plants by status badge toggle', async () => {
    const user = userEvent.setup();

    renderWithProviders(<Dashboard />);

    await waitFor(() => {
      expect(screen.getByText('Monstera')).toBeInTheDocument();
    });

    await user.click(screen.getByText(/1 need watering/));

    await waitFor(() => {
      expect(screen.queryByText('Monstera')).not.toBeInTheDocument();
      expect(screen.getByText('Ficus')).toBeInTheDocument();
    });

    await user.click(screen.getByText(/1 need watering/));

    await waitFor(() => {
      expect(screen.getByText('Monstera')).toBeInTheDocument();
    });
  });

  it('puts plants that need water first', async () => {
    renderWithProviders(<Dashboard />);

    await screen.findByText('Monstera');

    // Monstera has less moisture, but Ficus is the one that needs water.
    const rows = screen.getAllByText(/Monstera|Ficus/);
    expect(rows[0]).toHaveTextContent('Ficus');
  });

  it('changes the order from the sort menu and opens with it next time', async () => {
    const user = userEvent.setup();
    const { unmount } = renderWithProviders(<Dashboard />);
    await screen.findByText('Monstera');

    await user.click(screen.getByRole('button', { name: 'Sort plants' }));
    await user.click(await screen.findByText('Moisture (lowest first)'));
    expect(screen.getAllByText(/Monstera|Ficus/)[0]).toHaveTextContent('Monstera');

    unmount();
    renderWithProviders(<Dashboard />);
    await screen.findByText('Monstera');
    expect(screen.getAllByText(/Monstera|Ficus/)[0]).toHaveTextContent('Monstera');
  });

  it('counts plants without a sensor apart from offline ones', async () => {
    setupPlants({ plants: [buildPlant({ name: 'Orchid', statuses: ['NO_SENSOR'] })] });

    renderWithProviders(<Dashboard />);

    expect(await screen.findByText('1 without a sensor')).toBeInTheDocument();
    expect(screen.getByText('0 offline')).toBeInTheDocument();
  });

  it('scrolls to weather widget when setLocation param is present', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const scrollIntoView = vi.fn();
      Element.prototype.scrollIntoView = scrollIntoView;

      renderWithProviders(<Dashboard />, { route: '/dashboard?setLocation=1' });

      await waitFor(() => {
        expect(screen.getByText('Monstera')).toBeInTheDocument();
      });

      expect(weatherWidgetMock).toHaveBeenCalledWith(
        expect.objectContaining({ locationSetupPrompt: true }),
      );

      await vi.advanceTimersByTimeAsync(150);

      expect(scrollIntoView).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('clears setLocation param after weather location is set', async () => {
    const user = userEvent.setup();

    renderWithProviders(<Dashboard />, { route: '/dashboard?setLocation=1' });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Confirm location' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Confirm location' }));

    await waitFor(() => {
      expect(weatherWidgetMock).toHaveBeenCalledWith(
        expect.objectContaining({ locationSetupPrompt: false }),
      );
    });
  });

  it('highlights and scrolls to the plant of a notification, for a few seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const scrollIntoView = vi.fn();
      Element.prototype.scrollIntoView = scrollIntoView;

      renderWithProviders(<Dashboard />, { route: '/dashboard?highlightPlant=1' });

      await vi.advanceTimersByTimeAsync(150);
      const row = scrollIntoView.mock.contexts[0] as HTMLElement;
      expect(row).toHaveTextContent('Monstera');
      expect(row).toHaveClass('leaderboard-row--highlighted');

      await vi.advanceTimersByTimeAsync(4000);
      await waitFor(() => expect(row).not.toHaveClass('leaderboard-row--highlighted'));
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows reset filters empty state when filters hide all plants', async () => {
    const user = userEvent.setup();

    renderWithProviders(<Dashboard />);

    await waitFor(() => {
      expect(screen.getByText('Monstera')).toBeInTheDocument();
    });

    await user.type(screen.getByPlaceholderText('Search plants…'), 'NoMatch');

    await waitFor(() => {
      expect(screen.getByText('No plants match your filters')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Reset filters' }));

    await waitFor(() => {
      expect(screen.getByText('Monstera')).toBeInTheDocument();
    });
  });

  it('opens plant detail modal when a plant is clicked', async () => {
    const user = userEvent.setup();

    renderWithProviders(<Dashboard />);

    await waitFor(() => {
      expect(screen.getByText('Monstera')).toBeInTheDocument();
    });

    await user.click(screen.getByText('Monstera'));

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
  });

  it('refreshes on request', async () => {
    const user = userEvent.setup();
    const { refresh } = setupPlants();
    renderWithProviders(<Dashboard />);

    await user.click(screen.getByRole('button', { name: 'Refresh dashboard' }));

    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('resumes a snoozed reminder from the leaderboard', async () => {
    const user = userEvent.setup();
    const { unsnooze } = setupPlants({
      snoozesByPlantId: new Map([[1, {
        reason: 'later',
        snoozedAt: new Date().toISOString(),
        snoozedUntil: new Date(Date.now() + 23.5 * 3_600_000).toISOString(),
      }]]),
    });
    renderWithProviders(<Dashboard />);

    expect(screen.getByText('Snoozed · 23h left')).toBeInTheDocument();
    await user.click(screen.getByLabelText('Remove snooze'));

    expect(unsnooze).toHaveBeenCalledWith(1);
  });

  it('passes on that the person watered a plant', async () => {
    const user = userEvent.setup();
    const { markAsWatered } = setupPlants();
    renderWithProviders(<Dashboard />);

    await user.click(screen.getByRole('button', { name: 'I watered it: Ficus' }));

    expect(markAsWatered).toHaveBeenCalledWith(ficus);
  });

  it('says that a reported watering waits for the next reading', () => {
    setupPlants({
      snoozesByPlantId: new Map([[2, {
        reason: 'watered',
        snoozedAt: new Date().toISOString(),
        snoozedUntil: new Date(Date.now() + 8 * 3_600_000).toISOString(),
      }]]),
    });
    renderWithProviders(<Dashboard />);

    expect(screen.getByText(/You watered it/)).toBeInTheDocument();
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

    expect(screen.getByText('No plants yet')).toBeInTheDocument();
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

  it('closes plant detail modal', async () => {
    const user = userEvent.setup();

    renderWithProviders(<Dashboard />);

    await waitFor(() => {
      expect(screen.getByText('Monstera')).toBeInTheDocument();
    });

    await user.click(screen.getByText('Monstera'));
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
