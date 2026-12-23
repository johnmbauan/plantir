import { render, type RenderOptions } from '@testing-library/react';
import { MantineProvider, createTheme } from '@mantine/core';
import { MemoryRouter, type MemoryRouterProps } from 'react-router-dom';
import type { ReactElement, ReactNode } from 'react';
import { AuthProvider } from '@/context/AuthContext';
import { ProfileProvider } from '@/context/ProfileContext';
import { WeatherCityProvider } from '@/context/WeatherCityContext';
import { LanguageContext } from '@/context/LanguageContext';

/**
 * Provides a static English locale without making any DB calls.
 * Components using useLanguage() receive locale='en' and a no-op setLocale.
 */
function MockLanguageProvider({ children }: { children: ReactNode }) {
  return (
    <LanguageContext.Provider value={{ locale: 'en', setLocale: async () => {} }}>
      {children}
    </LanguageContext.Provider>
  );
}

export { screen, waitFor, within } from '@testing-library/react';

/**
 * Turns Mantine's open and close animations off, together with the reduced-motion answer that
 * `setup.ts` gives every media query check.
 */
const THEME_WITHOUT_ANIMATIONS = createTheme({ respectReducedMotion: true });

/**
 * Provides Mantine to a test with its animations turned off.
 * A Mantine animation ends on a timer. On a slow machine that timer can fire after the test file's
 * page is torn down, and Vitest then fails the whole run even though every test passed.
 */
export function TestMantineProvider({ children }: { children: ReactNode }) {
  return <MantineProvider theme={THEME_WITHOUT_ANIMATIONS}>{children}</MantineProvider>;
}

interface RenderWithProvidersOptions extends Omit<RenderOptions, 'wrapper'> {
  route?: string
  routerProps?: MemoryRouterProps
}

function AllProviders({
  children,
  route = '/',
  routerProps,
}: {
  children: ReactNode
  route?: string
  routerProps?: MemoryRouterProps
}) {
  return (
    <TestMantineProvider>
      <MemoryRouter initialEntries={[route]} {...routerProps}>
        <AuthProvider>
          <ProfileProvider>
            <MockLanguageProvider>
              <WeatherCityProvider>{children}</WeatherCityProvider>
            </MockLanguageProvider>
          </ProfileProvider>
        </AuthProvider>
      </MemoryRouter>
    </TestMantineProvider>
  );
}

export function renderWithProviders(
  ui: ReactElement,
  { route, routerProps, ...options }: RenderWithProvidersOptions = {},
) {
  return render(ui, {
    wrapper: ({ children }) => (
      <AllProviders route={route} routerProps={routerProps}>
        {children}
      </AllProviders>
    ),
    ...options,
  });
}
