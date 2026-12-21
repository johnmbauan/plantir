import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { buildPlant } from '@/test/builders/plant';
import { renderWithProviders, screen } from '@/test/render';
import type { EnrichedPlant } from '@/types';
import type { ShelvedPlant } from '@/utils/plantShelves';
import type { RainDay } from '@/utils/rainForecast';
import PlantCareActions from './PlantCareActions';

function renderActions(
  plant: Partial<EnrichedPlant>,
  { rainDay = null, ...shelved }: Partial<ShelvedPlant> & { rainDay?: RainDay | null } = {},
) {
  const handlers = {
    onMarkAsWatered: vi.fn().mockResolvedValue(undefined),
    onRemindLater: vi.fn().mockResolvedValue(undefined),
    onUndo: vi.fn().mockResolvedValue(undefined),
  };
  const shelvedPlant: ShelvedPlant = {
    plant: buildPlant({ name: 'Basilico', ...plant }),
    daysLeft: null,
    wateringReport: null,
    remindedAgainAt: null,
    ...shelved,
  };
  renderWithProviders(
    <PlantCareActions shelvedPlant={shelvedPlant} rainDay={rainDay} conditionId="condition" {...handlers} />,
  );
  return { plant: shelvedPlant.plant, ...handlers };
}

const thirsty = { statuses: ['WATERING_NEEDED' as const] };

describe('PlantCareActions', () => {
  it('reports a watering', async () => {
    const user = userEvent.setup();
    const { plant, onMarkAsWatered } = renderActions(thirsty);

    await user.click(screen.getByRole('button', { name: 'I watered it: Basilico' }));

    expect(onMarkAsWatered).toHaveBeenCalledWith(plant);
  });

  it('reminds again tomorrow, whatever the weather does to an indoor plant', async () => {
    const user = userEvent.setup();
    const { plant, onRemindLater } = renderActions(thirsty, { rainDay: 'tomorrow' });

    await user.click(screen.getByRole('button', { name: 'Remind me tomorrow: Basilico' }));

    expect(onRemindLater).toHaveBeenCalledWith(plant, 24);
  });

  it.each([
    ['today', 24],
    ['tomorrow', 48],
  ] as const)('waits for rain that is due %s with an outdoor plant', async (rainDay, hours) => {
    const user = userEvent.setup();
    const { plant, onRemindLater } = renderActions({ ...thirsty, is_outdoor: true }, { rainDay });

    await user.click(screen.getByRole('button', { name: 'Wait for the rain: Basilico' }));

    expect(onRemindLater).toHaveBeenCalledWith(plant, hours);
  });

  it.each([
    ['a reported watering', { wateringReport: 'waiting' as const }],
    ['a paused reminder', { remindedAgainAt: '2026-12-22T12:00:00Z' }],
  ])('offers to undo %s, and nothing else', async (_case, shelved) => {
    const user = userEvent.setup();
    const { plant, onUndo } = renderActions(thirsty, shelved);

    expect(screen.getAllByRole('button')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Undo: Basilico' }));

    expect(onUndo).toHaveBeenCalledWith(plant);
  });

  it('moves the keyboard focus to the button that replaces the pressed one', async () => {
    const user = userEvent.setup();
    const plant = buildPlant({ name: 'Basilico', ...thirsty });

    function PlantThatCanBeWatered() {
      const [watered, setWatered] = useState(false);
      return (
        <PlantCareActions
          shelvedPlant={{ plant, daysLeft: null, wateringReport: watered ? 'waiting' : null, remindedAgainAt: null }}
          rainDay={null}
          conditionId="condition"
          onMarkAsWatered={async () => setWatered(true)}
          onRemindLater={vi.fn()}
          onUndo={async () => setWatered(false)}
        />
      );
    }
    renderWithProviders(<PlantThatCanBeWatered />);

    await user.tab();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('button', { name: 'Undo: Basilico' })).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(await screen.findByRole('button', { name: 'I watered it: Basilico' })).toHaveFocus();
  });

  it('leads to the sensor of a silent plant', () => {
    renderActions({ statuses: ['OFFLINE', 'WATERING_NEEDED'], deviceId: 40 });

    expect(screen.getByRole('link', { name: 'See its sensor: Basilico' })).toHaveAttribute(
      'href',
      '/plants-center?tab=devices&deviceId=40',
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('leads to registering a sensor for a plant without one', () => {
    renderActions({ statuses: ['NO_SENSOR'] });

    expect(screen.getByRole('link', { name: 'Add a sensor: Basilico' })).toHaveAttribute(
      'href',
      '/plants-center?tab=devices&register=1',
    );
  });

  it('offers nothing for a plant with enough water', () => {
    renderActions({ statuses: ['HEALTHY'] });

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
