import '@/test/mocks/supabase';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { mockSession, resetSupabaseMocks } from '@/test/mocks/supabase';
import { buildSession } from '@/test/builders/session';
import { clearPendingPasswordSetup, markPendingPasswordSetup } from '@/utils/passwordSetup';
import { useRedirectWhenSignedIn } from './useRedirectWhenSignedIn';

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => navigate };
});

function wrapper({ children }: { children: ReactNode }) {
  return createElement(MemoryRouter, null, createElement(AuthProvider, null, children));
}

describe('useRedirectWhenSignedIn', () => {
  beforeEach(() => {
    resetSupabaseMocks();
    clearPendingPasswordSetup();
    vi.clearAllMocks();
  });

  it('shows the page to a visitor who is not signed in', async () => {
    mockSession(null);
    const { result } = renderHook(() => useRedirectWhenSignedIn(), { wrapper });

    await waitFor(() => expect(result.current.isPageHidden).toBe(false));
    expect(navigate).not.toHaveBeenCalled();
  });

  it('sends a signed-in person to their plants and keeps the page hidden', async () => {
    mockSession(buildSession());
    const { result } = renderHook(() => useRedirectWhenSignedIn(), { wrapper });

    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/plants', { replace: true }));
    expect(result.current.isPageHidden).toBe(true);
  });

  it('sends an invited person to choose a password', async () => {
    markPendingPasswordSetup();
    mockSession(buildSession());
    renderHook(() => useRedirectWhenSignedIn(), { wrapper });

    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/set-password', { replace: true }));
  });
});
