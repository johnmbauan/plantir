import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useSearchParams } from 'react-router-dom';
import {
  useConsumeSearchParam,
  useRemoveSearchParam,
  type ConsumeSearchParamOptions,
} from './useConsumeSearchParam';

/** Renders a hook inside a router that starts at the given address. */
function renderAtAddress<Props, Result>(
  address: string,
  useHook: (props: Props) => Result,
  initialProps: Props,
) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[address]}>{children}</MemoryRouter>
  );
  return renderHook(useHook, { wrapper, initialProps });
}

/** Holds what the consuming hook gets in each test. */
interface ConsumeProps {
  onValue: (value: string) => boolean | void;
  options?: ConsumeSearchParamOptions;
}

/** Consumes the "register" parameter and returns the address that is left. */
function useConsumeRegister({ onValue, options }: ConsumeProps) {
  useConsumeSearchParam('register', onValue, options);
  return useSearchParams()[0].toString();
}

describe('useConsumeSearchParam', () => {
  it('acts on the value once and removes only that parameter', () => {
    const onValue = vi.fn();

    const { result, rerender } = renderAtAddress('/sensors?register=1&plantId=4', useConsumeRegister, { onValue });
    rerender({ onValue });

    expect(onValue).toHaveBeenCalledTimes(1);
    expect(onValue).toHaveBeenCalledWith('1');
    expect(result.current).toBe('plantId=4');
  });

  it('does nothing when the parameter is not in the address', () => {
    const onValue = vi.fn();

    const { result } = renderAtAddress('/sensors?plantId=4', useConsumeRegister, { onValue });

    expect(onValue).not.toHaveBeenCalled();
    expect(result.current).toBe('plantId=4');
  });

  it('waits until the page is ready', () => {
    const onValue = vi.fn();
    const { result, rerender } = renderAtAddress('/sensors?register=1', useConsumeRegister, {
      onValue,
      options: { isReady: false },
    });
    expect(onValue).not.toHaveBeenCalled();
    expect(result.current).toBe('register=1');

    rerender({ onValue, options: { isReady: true } });

    expect(onValue).toHaveBeenCalledWith('1');
    expect(result.current).toBe('');
  });

  it('leaves the parameter when the page cannot act on it yet', () => {
    const { result } = renderAtAddress('/sensors?register=1', useConsumeRegister, { onValue: () => false });

    expect(result.current).toBe('register=1');
  });
});

describe('useRemoveSearchParam', () => {
  it('removes one parameter and keeps the rest', () => {
    const { result } = renderAtAddress('/?setLocation=1&filter=dry', () => ({
      removeSearchParam: useRemoveSearchParam(),
      address: useSearchParams()[0].toString(),
    }), undefined);

    act(() => result.current.removeSearchParam('setLocation'));

    expect(result.current.address).toBe('filter=dry');
  });
});
