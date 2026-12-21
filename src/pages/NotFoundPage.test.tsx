import '@/test/mocks/supabase';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders, screen } from '@/test/render';
import { buildSession } from '@/test/builders/session';
import { mockSession, resetSupabaseMocks } from '@/test/mocks/supabase';
import NotFoundPage from './NotFoundPage';

describe('NotFoundPage', () => {
  beforeEach(() => {
    resetSupabaseMocks();
  });

  it('sends visitors to the home page', async () => {
    mockSession(null);
    renderWithProviders(<NotFoundPage />);

    expect(await screen.findByRole('heading', { name: "This page doesn't exist" })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/');
  });

  it('sends signed-in people to the dashboard', async () => {
    mockSession(buildSession());
    renderWithProviders(<NotFoundPage />);

    expect(await screen.findByRole('link', { name: 'Go to the dashboard' })).toHaveAttribute(
      'href',
      '/dashboard',
    );
  });
});
