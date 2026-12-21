import { useState, type ComponentProps } from 'react';
import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import PlantFilterBar from '@/components/PlantFilterBar';

function StatefulPlantFilterBar(
  props: Omit<ComponentProps<typeof PlantFilterBar>, 'search' | 'onSearchChange'>,
) {
  const [search, setSearch] = useState('');
  return <PlantFilterBar {...props} search={search} onSearchChange={setSearch} />;
}

const defaultCounts = {
  healthy: 3,
  wateringNeeded: 1,
  offline: 0,
  rechargeNeeded: 2,
  noSensor: 0,
};

const defaultProps = {
  counts: defaultCounts,
  activeFilter: 'all' as const,
  search: '',
  sortBy: 'name' as const,
  onToggleFilter: vi.fn(),
  onSearchChange: vi.fn(),
  onSortChange: vi.fn(),
  onRefresh: vi.fn(),
  onAddPlant: vi.fn(),
};

describe('PlantFilterBar', () => {
  it('shows plant count badges', () => {
    renderWithProviders(<PlantFilterBar {...defaultProps} />);

    expect(screen.getByText(/3 healthy/)).toBeInTheDocument();
    expect(screen.getByText(/1 need watering/)).toBeInTheDocument();
    expect(screen.getByText(/2 need recharge/)).toBeInTheDocument();
  });

  it('opens the form to add a plant', async () => {
    const user = userEvent.setup();
    const onAddPlant = vi.fn();

    renderWithProviders(<PlantFilterBar {...defaultProps} onAddPlant={onAddPlant} />);

    await user.click(screen.getByRole('button', { name: 'Add plant' }));
    expect(onAddPlant).toHaveBeenCalledTimes(1);
  });

  it('calls onToggleFilter when a status badge is clicked', async () => {
    const user = userEvent.setup();
    const onToggleFilter = vi.fn();

    renderWithProviders(<PlantFilterBar {...defaultProps} onToggleFilter={onToggleFilter} />);

    await user.click(screen.getByText(/3 healthy/));
    expect(onToggleFilter).toHaveBeenCalledWith('HEALTHY');
  });

  it('updates the search field when typing', async () => {
    const user = userEvent.setup();

    renderWithProviders(<StatefulPlantFilterBar {...defaultProps} />);

    await user.click(screen.getByRole('button', { name: 'Search plants' }));
    await user.type(screen.getByPlaceholderText('Search plants…'), 'fern');
    expect(screen.getByDisplayValue('fern')).toBeInTheDocument();
  });

  it('calls onRefresh when refresh button is clicked', async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();

    renderWithProviders(<PlantFilterBar {...defaultProps} onRefresh={onRefresh} />);

    await user.click(screen.getByRole('button', { name: 'Refresh plants' }));
    expect(onRefresh).toHaveBeenCalledOnce();
  });

  it('calls onToggleFilter for offline and recharge badges', async () => {
    const user = userEvent.setup();
    const onToggleFilter = vi.fn();

    renderWithProviders(
      <PlantFilterBar
        {...defaultProps}
        counts={{ ...defaultCounts, offline: 2 }}
        onToggleFilter={onToggleFilter}
      />,
    );

    await user.click(screen.getByText(/2 offline/));
    expect(onToggleFilter).toHaveBeenCalledWith('OFFLINE');

    await user.click(screen.getByText(/2 need recharge/));
    expect(onToggleFilter).toHaveBeenCalledWith('RECHARGE_NEEDED');
  });

  it('offers the no-sensor filter only when a plant has no sensor', async () => {
    const user = userEvent.setup();
    const onToggleFilter = vi.fn();
    const { rerender } = renderWithProviders(
      <PlantFilterBar {...defaultProps} onToggleFilter={onToggleFilter} />,
    );

    expect(screen.queryByText(/without a sensor/)).not.toBeInTheDocument();

    rerender(
      <PlantFilterBar
        {...defaultProps}
        counts={{ ...defaultCounts, noSensor: 1 }}
        onToggleFilter={onToggleFilter}
      />,
    );

    await user.click(screen.getByText('1 without a sensor'));
    expect(onToggleFilter).toHaveBeenCalledWith('NO_SENSOR');
  });

  it('keeps the no-sensor filter visible while it is active, so it can be turned off', () => {
    renderWithProviders(<PlantFilterBar {...defaultProps} activeFilter="NO_SENSOR" />);

    expect(screen.getByRole('button', { name: 'without a sensor' })).toHaveClass('filter-chip--active');
  });

  it('calls onSortChange when sort option is selected', async () => {
    const user = userEvent.setup();
    const onSortChange = vi.fn();

    renderWithProviders(<PlantFilterBar {...defaultProps} onSortChange={onSortChange} />);

    await user.click(screen.getByRole('button', { name: 'Sort plants' }));
    await user.click(await screen.findByText('Moisture (lowest first)'));

    expect(onSortChange).toHaveBeenCalledWith('humidity-low');
  });

  it('applies active styling to the selected filter badge', () => {
    renderWithProviders(
      <PlantFilterBar {...defaultProps} activeFilter="WATERING_NEEDED" />,
    );

    const activeBadge = screen.getByRole('button', { name: 'need watering' });
    expect(activeBadge).toHaveClass('filter-chip--active');
    expect(activeBadge).not.toHaveClass('filter-chip--static');
  });
});
