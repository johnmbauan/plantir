import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import PlantNotShownMessage, { BackLink } from './PlantNotShownMessage';

describe('BackLink', () => {
  it('links back with the label it is given', () => {
    renderWithProviders(<BackLink to="/plants/4" label="Fern" />);

    expect(screen.getByRole('link', { name: 'Fern' })).toHaveAttribute('href', '/plants/4');
  });
});

describe('PlantNotShownMessage', () => {
  it('offers to try again when the plant could not be loaded', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    renderWithProviders(<PlantNotShownMessage reason="loadFailed" onRetry={onRetry} />);

    expect(screen.getByRole('link', { name: 'Plants' })).toHaveAttribute('href', '/plants');
    expect(screen.getByRole('heading', { level: 1, name: 'This plant could not be loaded' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('sends the person to their plants when the plant is not in the list', () => {
    renderWithProviders(<PlantNotShownMessage reason="notFound" />);

    expect(screen.getByRole('heading', { level: 1, name: 'This plant is not in your list' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to your plants' })).toHaveAttribute('href', '/plants');
  });
});
