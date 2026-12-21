import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { buildPlant } from '@/test/builders/plant';
import { renderWithProviders, screen, within } from '@/test/render';
import type { PlantShelf, ShelvedPlant } from '@/utils/plantShelves';
import PlantShelves from './PlantShelves';

function buildShelvedPlant(id: number, name: string): ShelvedPlant {
  return { plant: buildPlant({ id, name }), daysLeft: null, wateringReport: null, remindedAgainAt: null };
}

function renderShelves(shelves: PlantShelf[], compact = false) {
  const onOpenPlant = vi.fn();
  renderWithProviders(
    <PlantShelves
      shelves={shelves}
      previousMoistureByPlantId={new Map()}
      rainDay={null}
      compact={compact}
      highlightedPlantId={2}
      onOpenPlant={onOpenPlant}
      onMarkAsWatered={vi.fn()}
      onRemindLater={vi.fn()}
      onUndo={vi.fn()}
    />,
  );
  return { onOpenPlant };
}

describe('PlantShelves', () => {
  it('shows every shelf with its plants, in the order it gets them', () => {
    renderShelves([
      { name: 'today', plants: [buildShelvedPlant(1, 'Basilico')] },
      { name: 'cantTell', plants: [buildShelvedPlant(2, 'Limone'), buildShelvedPlant(3, 'Orchidea')] },
    ]);

    const shelves = screen.getAllByRole('region');
    expect(shelves.map((shelf) => within(shelf).getByRole('heading', { level: 2 }).textContent)).toEqual([
      'Today',
      "Can't tell",
    ]);
    expect(within(shelves[1]).getAllByRole('listitem')).toHaveLength(2);
  });

  it('explains the shelf for plants without an estimate', () => {
    renderShelves([{ name: 'fineForNow', plants: [buildShelvedPlant(1, 'Aloe')] }]);

    expect(screen.getByText(/too early to say/)).toBeInTheDocument();
  });

  it('highlights one plant, and passes on which plant is opened', async () => {
    const user = userEvent.setup();
    const limone = buildShelvedPlant(2, 'Limone');
    const { onOpenPlant } = renderShelves([{ name: 'later', plants: [buildShelvedPlant(1, 'Aloe'), limone] }]);

    const [aloe, highlighted] = screen.getAllByRole('listitem');
    expect(aloe).not.toHaveClass('shelf-plant--highlighted');
    expect(highlighted).toHaveClass('shelf-plant--highlighted');

    await user.click(screen.getByRole('button', { name: 'Limone' }));
    expect(onOpenPlant).toHaveBeenCalledWith(limone.plant);
  });
});
