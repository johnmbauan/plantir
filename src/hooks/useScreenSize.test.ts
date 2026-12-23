import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useIsPhone, useIsWideScreen } from './useScreenSize';

const originalMatchMedia = window.matchMedia;

/** Makes the screen match only the given media query. */
function matchOnly(matchingQuery: string) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: query === matchingQuery,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }));
}

describe('useScreenSize', () => {
  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });

  it('tells a phone screen apart', () => {
    matchOnly('(max-width: 47.99em)');

    expect(renderHook(() => useIsPhone()).result.current).toBe(true);
    expect(renderHook(() => useIsWideScreen()).result.current).toBe(false);
  });

  it('tells a wide screen apart', () => {
    matchOnly('(min-width: 62em)');

    expect(renderHook(() => useIsPhone()).result.current).toBe(false);
    expect(renderHook(() => useIsWideScreen()).result.current).toBe(true);
  });
});
