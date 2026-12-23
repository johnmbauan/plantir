import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { buildPlant } from '@/test/builders/plant';
import { usePlantsPageAddress, type PlantsPageAddressOptions } from './usePlantsPageAddress';

const originalScrollIntoView = Element.prototype.scrollIntoView;
const scrollIntoView = vi.fn();

/** Renders the hook at the given address, next to the two elements it scrolls to. */
function renderAddressHook(route: string, changes: Partial<PlantsPageAddressOptions> = {}) {
  const options: PlantsPageAddressOptions = {
    isLoading: false,
    plants: [buildPlant({ id: 1 })],
    onAddPlantRequested: vi.fn(),
    onHighlightEnded: vi.fn(),
    ...changes,
  };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[route]}>
      <div id="weather-widget" />
      <div id="plant-row-1" />
      {children}
    </MemoryRouter>
  );
  const view = renderHook(
    (props: PlantsPageAddressOptions) => ({ address: usePlantsPageAddress(props), query: useLocation().search }),
    { wrapper, initialProps: options },
  );
  return { ...view, options };
}

/** Gives the id of the element that scrollIntoView was last called on. */
function getLastScrolledElementId(): string | undefined {
  const contexts = scrollIntoView.mock.contexts;
  return (contexts[contexts.length - 1] as HTMLElement | undefined)?.id;
}

describe('usePlantsPageAddress', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    scrollIntoView.mockReset();
    Element.prototype.scrollIntoView = scrollIntoView;
  });

  afterEach(() => {
    vi.useRealTimers();
    Element.prototype.scrollIntoView = originalScrollIntoView;
  });

  it('shows every plant when the address names no filter', () => {
    const { result } = renderAddressHook('/plants');

    expect(result.current.address.activeFilter).toBe('all');
    expect(result.current.address.highlightedPlantId).toBeNull();
    expect(result.current.address.isLocationSetupRequested).toBe(false);
  });

  it('reads the status filter from the address', () => {
    const { result } = renderAddressHook('/plants?filter=OFFLINE');

    expect(result.current.address.activeFilter).toBe('OFFLINE');
  });

  it('ignores a filter in the address that is not a status', () => {
    const { result } = renderAddressHook('/plants?filter=SOMETHING');

    expect(result.current.address.activeFilter).toBe('all');
  });

  it('puts the filter in the address and takes it out again', () => {
    const { result } = renderAddressHook('/plants?highlightPlant=1');

    act(() => result.current.address.setActiveFilter('WATERING_NEEDED'));
    expect(result.current.query).toBe('?highlightPlant=1&filter=WATERING_NEEDED');

    act(() => result.current.address.setActiveFilter('all'));
    expect(result.current.query).toBe('?highlightPlant=1');
  });

  it('opens the form to add a plant once when getting started links here', () => {
    const { result, options } = renderAddressHook('/plants?addPlant=1');

    expect(options.onAddPlantRequested).toHaveBeenCalledTimes(1);
    expect(result.current.query).toBe('');
  });

  it('scrolls to the weather widget when the location is requested, until it is set', () => {
    const { result } = renderAddressHook('/plants?setLocation=1&filter=OFFLINE');

    expect(result.current.address.isLocationSetupRequested).toBe(true);
    act(() => vi.advanceTimersByTime(100));
    expect(getLastScrolledElementId()).toBe('weather-widget');

    act(() => result.current.address.clearLocationSetupRequest());
    expect(result.current.address.isLocationSetupRequested).toBe(false);
    expect(result.current.query).toBe('?filter=OFFLINE');
  });

  it('leaves the address alone when the location was not requested', () => {
    const { result } = renderAddressHook('/plants?filter=OFFLINE');

    act(() => result.current.address.clearLocationSetupRequest());

    expect(result.current.query).toBe('?filter=OFFLINE');
  });

  it('scrolls to the highlighted plant, then clears the address after a few seconds', () => {
    const { result, options } = renderAddressHook('/plants?highlightPlant=1&filter=OFFLINE');

    expect(result.current.address.highlightedPlantId).toBe(1);
    act(() => vi.advanceTimersByTime(100));
    expect(getLastScrolledElementId()).toBe('plant-row-1');

    act(() => vi.advanceTimersByTime(3900));
    expect(options.onHighlightEnded).toHaveBeenCalledTimes(1);
    expect(result.current.query).toBe('');
    expect(result.current.address.highlightedPlantId).toBeNull();
  });

  it('waits for the plants to load before it scrolls to the highlighted plant', () => {
    const { rerender, options } = renderAddressHook('/plants?highlightPlant=1', { isLoading: true });

    act(() => vi.advanceTimersByTime(5000));
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(options.onHighlightEnded).not.toHaveBeenCalled();

    rerender({ ...options, isLoading: false });
    act(() => vi.advanceTimersByTime(100));
    expect(getLastScrolledElementId()).toBe('plant-row-1');
  });
});
