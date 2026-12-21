import { describe, expect, it } from 'vitest';
import { renderWithProviders, screen } from '@/test/render';
import PlantPageMessage, { BackLink } from './PlantPageMessage';

describe('PlantPageMessage', () => {
  it('shows a title, a few words, what to do next and the way back', () => {
    renderWithProviders(
      <PlantPageMessage
        backLink={<BackLink to="/plants" label="Plants" />}
        title="This plant is not in your list"
        description="It may have been deleted."
        action={<button type="button">Go to your plants</button>}
      />,
    );

    expect(screen.getByRole('link', { name: 'Plants' })).toHaveAttribute('href', '/plants');
    expect(screen.getByRole('heading', { level: 1, name: 'This plant is not in your list' })).toBeInTheDocument();
    expect(screen.getByText('It may have been deleted.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Go to your plants' })).toBeInTheDocument();
  });
});
