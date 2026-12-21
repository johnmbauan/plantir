import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { buildPlant } from '@/test/builders/plant';
import { renderWithProviders, screen } from '@/test/render';
import type { EnrichedPlant } from '@/types';
import ShelfPlant from './ShelfPlant';

function renderShelfPlant(plant: Partial<EnrichedPlant>, highlighted = false) {
  const onOpenPlant = vi.fn();
  const enrichedPlant = buildPlant({ id: 7, name: 'Basilico', humidityPercent: 41, ...plant });
  renderWithProviders(
    <ul>
      <ShelfPlant
        shelvedPlant={{ plant: enrichedPlant, daysLeft: 3, wateringReport: null, remindedAgainAt: null }}
        previousMoisture={null}
        rainDay={null}
        highlighted={highlighted}
        onOpenPlant={onOpenPlant}
        onMarkAsWatered={vi.fn()}
        onRemindLater={vi.fn()}
        onUndo={vi.fn()}
      />
    </ul>,
  );
  return { plant: enrichedPlant, onOpenPlant };
}

describe('ShelfPlant', () => {
  it('shows the pot, the name and the condition', () => {
    renderShelfPlant({ foliageShape: 'cactus' });

    expect(screen.getByTestId('foliage-cactus')).toBeInTheDocument();
    expect(screen.getByTestId('pot-wet-soil')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Basilico' })).toBeInTheDocument();
    expect(screen.getByText('about 3 days left')).toBeInTheDocument();
  });

  it('opens the plant', async () => {
    const user = userEvent.setup();
    const { plant, onOpenPlant } = renderShelfPlant({});

    await user.click(screen.getByRole('button', { name: 'Basilico' }));

    expect(onOpenPlant).toHaveBeenCalledWith(plant);
  });

  it('shows no moisture in the pot of a silent sensor, because the reading is old', () => {
    renderShelfPlant({ statuses: ['OFFLINE'] });

    expect(screen.queryByTestId('pot-wet-soil')).not.toBeInTheDocument();
    expect(screen.getByTestId('pot-probe')).toBeInTheDocument();
  });

  it('shows no probe in the pot of a plant without a sensor', () => {
    renderShelfPlant({ statuses: ['NO_SENSOR'], humidityPercent: null });

    expect(screen.queryByTestId('pot-probe')).not.toBeInTheDocument();
  });

  it('marks outdoor plants', () => {
    renderShelfPlant({ is_outdoor: true });

    expect(screen.getByRole('img', { name: 'Outdoor plant' })).toBeInTheDocument();
  });

  it('can be found and highlighted by a link from a notification', () => {
    renderShelfPlant({}, true);

    const item = screen.getByRole('listitem');
    expect(item).toHaveAttribute('id', 'plant-row-7');
    expect(item).toHaveClass('shelf-plant--highlighted');
  });
});
