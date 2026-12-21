import { describe, it, expect } from 'vitest';
import { renderWithProviders, screen } from '@/test/render';
import PageLoading from './PageLoading';

describe('PageLoading', () => {
  it('tells screen readers that the page is loading', () => {
    renderWithProviders(<PageLoading />);

    expect(screen.getByRole('status', { name: 'Loading' })).toHaveAttribute('aria-busy', 'true');
  });

  it('fills the screen, or only the page area when the header stays', () => {
    const { unmount } = renderWithProviders(<PageLoading />);
    expect(screen.getByRole('status')).toHaveStyle({ height: '100svh' });
    unmount();

    renderWithProviders(<PageLoading isFullScreen={false} />);
    expect(screen.getByRole('status')).toHaveStyle({ height: 'calc(15rem * var(--mantine-scale))' });
  });
});
