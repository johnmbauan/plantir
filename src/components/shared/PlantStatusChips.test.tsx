import { describe, it, expect } from 'vitest';
import { renderWithProviders, screen } from '@/test/render';
import PlantStatusChips from '@/components/shared/PlantStatusChips';

describe('PlantStatusChips', () => {
  it('shows a label for each status', () => {
    renderWithProviders(
      <PlantStatusChips statuses={['WATERING_NEEDED', 'RECHARGE_NEEDED']} />,
    );

    expect(screen.getByText('Needs water')).toBeInTheDocument();
    expect(screen.getByText('Needs recharge')).toBeInTheDocument();
  });

  it('keeps Healthy icon-only by default and shows its label when expanded', () => {
    const { rerender } = renderWithProviders(<PlantStatusChips statuses={['HEALTHY']} />);

    const healthy = screen.getByRole('img', { name: 'Healthy' });
    expect(healthy).toHaveClass('filter-chip--icon-only');
    expect(healthy).toHaveClass('filter-chip--expand-label');

    rerender(<PlantStatusChips statuses={['HEALTHY']} expanded />);

    expect(screen.queryByRole('img', { name: 'Healthy' })).not.toBeInTheDocument();
    expect(screen.getByText('Healthy')).toBeInTheDocument();
  });

  it('never collapses statuses that need attention, or a missing sensor, to an icon', () => {
    renderWithProviders(
      <PlantStatusChips statuses={['WATERING_NEEDED', 'OFFLINE', 'RECHARGE_NEEDED', 'NO_SENSOR']} />,
    );

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('Needs water')).toBeInTheDocument();
    expect(screen.getByText('Offline')).toBeInTheDocument();
    expect(screen.getByText('Needs recharge')).toBeInTheDocument();
    expect(screen.getByText('No sensor')).toBeInTheDocument();
  });

  it('does not offer the statuses as buttons', () => {
    renderWithProviders(<PlantStatusChips statuses={['HEALTHY', 'RECHARGE_NEEDED']} />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
