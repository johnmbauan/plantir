import type { ComponentProps } from 'react';
import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import { buildPlant } from '@/test/builders/plant';
import { WATERING_COLOR } from '@/constants/plantStatus';
import type { PlantSnooze } from '@/types';
import PlantListRow from './PlantListRow';

vi.mock('@/components/plants/HumidityBar', () => ({
  default: (props: { barColor: string }) => (
    <div data-testid="humidity-bar" data-bar-color={props.barColor} />
  ),
}));

/** Renders one row for a plant with a calibrated sensor and no reminders, unless a case says otherwise. */
function Row(props: Partial<ComponentProps<typeof PlantListRow>>) {
  return (
    <PlantListRow
      plant={buildPlant()}
      index={0}
      isHighlighted={false}
      snooze={undefined}
      wateringReport={null}
      calibrationDueReason={null}
      onMarkAsWatered={vi.fn()}
      onUnsnooze={vi.fn()}
      onCalibrateSensor={vi.fn()}
      onShowRestartHelp={vi.fn()}
      {...props}
    />
  );
}

const NOW = new Date('2026-07-22T12:00:00.000Z');
const remindedLater: PlantSnooze = {
  reason: 'later',
  snoozedAt: '2026-07-22T11:00:00.000Z',
  snoozedUntil: '2026-07-23T11:00:00.000Z',
};

describe('PlantListRow', () => {
  it('uses the Storage thumbnail URL for plant photos', () => {
    renderWithProviders(
      <Row
        plant={buildPlant({
          name: 'Monstera',
          imageUrl: 'https://x.supabase.co/storage/v1/object/public/plant-images/user/abc.jpg',
        })}
      />,
    );

    expect(screen.getByRole('img', { name: 'Monstera' })).toHaveAttribute(
      'src',
      'https://x.supabase.co/storage/v1/object/public/plant-images/user/abc_thumb.jpg',
    );
  });

  it('shows the species name with a capital letter', () => {
    const plant = buildPlant();
    renderWithProviders(
      <Row plant={{ ...plant, species: { ...plant.species!, displayName: 'snake plant' } }} />,
    );

    expect(screen.getByText('Snake plant')).toBeInTheDocument();
  });

  it.each(['{Enter}', ' '])('opens the plant from the keyboard with "%s"', async (key) => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    renderWithProviders(<Row plant={buildPlant({ name: 'Fern' })} onOpen={onOpen} />);

    await user.tab();
    expect(screen.getByRole('button', { name: 'Fern' })).toHaveFocus();
    await user.keyboard(key);

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('does not offer a button when the row cannot be opened', () => {
    renderWithProviders(<Row plant={buildPlant({ name: 'Fern' })} />);

    expect(screen.getByText('Fern')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('colours the moisture bar from the plant statuses', () => {
    renderWithProviders(<Row plant={buildPlant({ statuses: ['WATERING_NEEDED'] })} />);

    expect(screen.getByTestId('humidity-bar')).toHaveAttribute('data-bar-color', WATERING_COLOR);
  });

  it.each([
    ['an offline plant without a reading', { statuses: ['OFFLINE' as const], humidityPercent: null, minHumidityThreshold: 30 }, 'var(--stone-500)'],
    ['a healthy plant without a threshold', { statuses: ['HEALTHY' as const], humidityPercent: 40, minHumidityThreshold: null }, 'var(--green-500)'],
  ])('uses the status bar colour for %s', (_case, changes, colour) => {
    renderWithProviders(<Row plant={buildPlant(changes)} />);

    expect(screen.getByTestId('humidity-bar')).toHaveAttribute('data-bar-color', colour);
  });

  it('shows the plant statuses', () => {
    renderWithProviders(<Row plant={buildPlant({ statuses: ['WATERING_NEEDED', 'RECHARGE_NEEDED'] })} />);

    expect(screen.getByText('Needs water')).toBeInTheDocument();
    expect(screen.getByText('Needs recharge')).toBeInTheDocument();
  });

  it('shows a healthy plant as an icon', () => {
    renderWithProviders(<Row plant={buildPlant({ statuses: ['HEALTHY'] })} />);

    expect(screen.getByRole('img', { name: 'Healthy' })).toBeInTheDocument();
  });

  it('emphasizes the last-seen time only when the reading is stale', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(NOW);
      const { unmount } = renderWithProviders(
        <Row plant={buildPlant({ lastMeasuredAt: '2026-07-22T11:00:00.000Z', sleepDurationSeconds: 28_800 })} />,
      );
      expect(screen.getByText('1h ago')).not.toHaveClass('leaderboard-time--stale');
      unmount();

      renderWithProviders(
        <Row plant={buildPlant({ lastMeasuredAt: '2026-07-22T02:00:00.000Z', sleepDurationSeconds: 28_800 })} />,
      );
      expect(screen.getByText('10h ago')).toHaveClass('leaderboard-time--stale');
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows the battery percent below the plant name', () => {
    renderWithProviders(<Row plant={buildPlant({ batteryPercent: 42 })} />);

    expect(screen.getByText('42%')).toBeInTheDocument();
  });

  it('shows the time a snooze still runs', () => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW.getTime());
    renderWithProviders(<Row snooze={remindedLater} />);

    expect(screen.getByText('Snoozed · 23h left')).toBeInTheDocument();
  });

  it('does not show a snooze that comes from a reported watering', () => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW.getTime());
    renderWithProviders(<Row snooze={{ ...remindedLater, reason: 'watered' }} />);

    expect(screen.queryByText(/Snoozed/)).not.toBeInTheDocument();
  });

  it('removes a snooze without opening the plant', async () => {
    const user = userEvent.setup();
    const onUnsnooze = vi.fn();
    const onOpen = vi.fn();
    vi.spyOn(Date, 'now').mockReturnValue(NOW.getTime());
    renderWithProviders(
      <Row plant={buildPlant({ id: 3 })} snooze={remindedLater} onUnsnooze={onUnsnooze} onOpen={onOpen} />,
    );

    await user.click(screen.getByLabelText('Remove snooze'));

    expect(onUnsnooze).toHaveBeenCalledWith(3);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('lets the person say that they watered a thirsty plant, without opening it', async () => {
    const user = userEvent.setup();
    const plant = buildPlant({ id: 3, name: 'Fern', statuses: ['WATERING_NEEDED'] });
    const onMarkAsWatered = vi.fn();
    const onOpen = vi.fn();
    renderWithProviders(<Row plant={plant} onMarkAsWatered={onMarkAsWatered} onOpen={onOpen} />);

    await user.click(screen.getByRole('button', { name: 'I watered it: Fern' }));

    expect(onMarkAsWatered).toHaveBeenCalledWith(plant);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('shows the outdoor plant indicator next to the name', () => {
    renderWithProviders(<Row plant={buildPlant({ name: 'Rosemary', isOutdoor: true })} />);

    expect(screen.getByLabelText('Outdoor plant')).toBeInTheDocument();
  });

  it('does not show the outdoor indicator for indoor plants', () => {
    renderWithProviders(<Row plant={buildPlant({ name: 'Fern', isOutdoor: false })} />);

    expect(screen.queryByLabelText('Outdoor plant')).not.toBeInTheDocument();
  });

  it('explains a silent sensor in the row, without opening the plant', async () => {
    const user = userEvent.setup();
    const onShowRestartHelp = vi.fn();
    const onOpen = vi.fn();
    const plant = buildPlant({ id: 3, name: 'Limone', deviceId: 8, statuses: ['OFFLINE'], lastMeasuredAt: null });
    renderWithProviders(<Row plant={plant} onShowRestartHelp={onShowRestartHelp} onOpen={onOpen} />);

    await user.click(screen.getByRole('button', { name: 'Show me how: Limone' }));

    expect(onShowRestartHelp).toHaveBeenCalledWith(plant);
    expect(onOpen).not.toHaveBeenCalled();
  });
});
