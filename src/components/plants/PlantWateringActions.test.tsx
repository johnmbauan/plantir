import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { buildPlant } from '@/test/builders/plant';
import { renderWithProviders, screen } from '@/test/render';
import type { EnrichedPlant } from '@/types';
import type { WateringReport } from '@/utils/wateringReport';
import PlantWateringActions from './PlantWateringActions';

const NOW = new Date('2026-12-21T12:00:00Z').getTime();
const minutesAgo = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();

const thirsty = { name: 'Basilico', statuses: ['WATERING_NEEDED' as const] };

function renderActions(
  changes: Partial<EnrichedPlant>,
  wateringReport: WateringReport | null = null,
  isHintShown = false,
) {
  const plant = buildPlant({ id: 7, name: 'Basilico', ...changes });
  const handlers = {
    onMarkAsWatered: vi.fn().mockResolvedValue(undefined),
    onUndo: vi.fn().mockResolvedValue(undefined),
  };
  renderWithProviders(
    <PlantWateringActions plant={plant} wateringReport={wateringReport} isHintShown={isHintShown} {...handlers} />,
  );
  return { plant, ...handlers };
}

describe('PlantWateringActions', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reports a watering', async () => {
    const user = userEvent.setup();
    const { plant, onMarkAsWatered } = renderActions(thirsty);

    await user.click(screen.getByRole('button', { name: 'I watered it: Basilico' }));

    expect(onMarkAsWatered).toHaveBeenCalledWith(plant);
  });

  it('says what reporting a watering does, when there is room for it', () => {
    renderActions(thirsty, null, true);

    expect(screen.getByRole('button', { name: 'I watered it: Basilico' })).toHaveAccessibleDescription(
      "Pauses the reminder until the sensor's next reading.",
    );
  });

  it('leaves out what reporting a watering does in the list', () => {
    renderActions(thirsty);

    expect(screen.queryByText("Pauses the reminder until the sensor's next reading.")).not.toBeInTheDocument();
  });

  it('offers to undo a reported watering, and nothing else', async () => {
    const user = userEvent.setup();
    const { onUndo } = renderActions(thirsty, 'waiting');

    expect(screen.getAllByRole('button')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Undo: Basilico' }));

    expect(onUndo).toHaveBeenCalledWith(7);
  });

  it.each([
    ['within 3 hours', { lastMeasuredAt: minutesAgo(60), sleepDurationSeconds: 4 * 3600 }],
    ['any moment', { lastMeasuredAt: minutesAgo(300), sleepDurationSeconds: 4 * 3600 }],
    ['any moment', { lastMeasuredAt: null, sleepDurationSeconds: 4 * 3600 }],
    ['any moment', { lastMeasuredAt: minutesAgo(60), sleepDurationSeconds: null }],
  ])('says that the next reading is due %s', (due, timing) => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
    renderActions({ ...thirsty, ...timing }, 'waiting');

    expect(screen.getByText(`You watered it. The next reading is due ${due}.`)).toBeInTheDocument();
    expect(screen.getByRole('button')).toHaveAccessibleDescription(/You watered it/);
  });

  it('asks to check the probe when the sensor noticed no water, and lets the person try again', () => {
    renderActions(thirsty, 'unnoticed');

    expect(screen.getByText(/The sensor hasn't noticed any water/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'I watered it: Basilico' })).toBeInTheDocument();
  });

  it('moves the keyboard focus to the button that replaces the pressed one', async () => {
    const user = userEvent.setup();
    const plant = buildPlant(thirsty);

    function PlantThatCanBeWatered() {
      const [watered, setWatered] = useState(false);
      return (
        <PlantWateringActions
          plant={plant}
          wateringReport={watered ? 'waiting' : null}
          onMarkAsWatered={async () => setWatered(true)}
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

  it.each([
    ['has enough water', { statuses: ['HEALTHY' as const] }],
    ['has no sensor', { statuses: ['NO_SENSOR' as const] }],
    ['has a sensor that is offline', { statuses: ['OFFLINE' as const, 'WATERING_NEEDED' as const] }],
  ])('offers nothing for a plant that %s', (_case, plant) => {
    renderActions(plant);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
