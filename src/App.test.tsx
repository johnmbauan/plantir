import '@/test/mocks/supabase';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { TestMantineProvider } from '@/test/render';
import App from './App';
import { mockSession, resetSupabaseMocks } from '@/test/mocks/supabase';
import { buildSession } from '@/test/builders/session';

vi.mock('@/pages/plants/PlantsPage', () => ({
  default: () => <div>Dashboard page</div>,
}));

vi.mock('@/pages/plant/PlantPage', () => ({
  default: () => <div>Plant page</div>,
}));

vi.mock('@/pages/sensors/SensorsPage', () => ({
  default: () => <div>Sensors page</div>,
}));

vi.mock('@/pages/settings/SettingsPage', () => ({
  default: () => <div>Settings page</div>,
}));

vi.mock('@/admin/AdminPage', () => ({
  default: () => <div>Admin page</div>,
}));

function renderApp(initialRoute = '/') {
  window.history.pushState({}, '', initialRoute);
  return render(
    <TestMantineProvider>
      <App />
    </TestMantineProvider>,
  );
}

describe('App', () => {
  beforeEach(() => {
    resetSupabaseMocks();
    mockSession(null);
  });

  it('renders landing page for unauthenticated visitors at the root', async () => {
    renderApp('/');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: "Your plant can't tell you it's thirsty. This can.",
        }),
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
    });
  });

  it('renders login page for unauthenticated users', async () => {
    renderApp('/login');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Plantir' })).toBeInTheDocument();
      expect(screen.getByTestId('brand-logo-mark')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    });
  });

  it('renders the Plants page for authenticated users', async () => {
    mockSession(buildSession());

    renderApp('/plants');

    await waitFor(() => {
      expect(screen.getByText('Dashboard page')).toBeInTheDocument();
    });
  });

  it('renders the page of a plant', async () => {
    mockSession(buildSession());

    renderApp('/plants/4');
    expect(await screen.findByText('Plant page')).toBeInTheDocument();
  });

  it('sends the old address that edited a plant to the plant page, where a dialog edits it now', async () => {
    mockSession(buildSession());

    renderApp('/plants/4/edit');

    expect(await screen.findByText('Plant page')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/plants/4');
  });

  it('renders the Sensors page for authenticated users', async () => {
    mockSession(buildSession());

    renderApp('/sensors');

    expect(await screen.findByText('Sensors page')).toBeInTheDocument();
  });

  it('sends the old dashboard address, which alert emails link to, to the Plants page', async () => {
    mockSession(buildSession());

    renderApp('/dashboard?highlightPlant=3');

    expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/plants');
    expect(window.location.search).toBe('?highlightPlant=3');
  });

  it('sends the old sensors tab address to the Sensors page', async () => {
    mockSession(buildSession());

    renderApp('/plants-center?tab=devices');

    expect(await screen.findByText('Sensors page')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/sensors');
  });

  it('sends the old Profile address to Settings, where the profile now lives', async () => {
    mockSession(buildSession());

    renderApp('/profile');

    expect(await screen.findByText('Settings page')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/settings');
  });

  it('renders the not-found page for an unknown address', async () => {
    renderApp('/no-such-page');

    expect(
      await screen.findByRole('heading', { name: "This page doesn't exist" }),
    ).toBeInTheDocument();
  });

  it('sends the old Plants Center address to the Plants page', async () => {
    mockSession(buildSession());

    renderApp('/plants-center');

    expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/plants');
  });
});
