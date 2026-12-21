import type { ComponentProps } from 'react';
import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import { buildPlant } from '@/test/builders/plant';
import { WATERING_COLOR } from '@/constants/plantStatus';
import type { PlantSnooze } from '@/types';
import PlantLeaderboard from './PlantLeaderboard';

vi.mock('@/components/HumidityBar', () => ({
  default: (props: { barColor: string }) => (
    <div data-testid="humidity-bar" data-bar-color={props.barColor} />
  ),
}));

/** Renders the list for plants whose reminders are all running, unless a case says otherwise. */
function Leaderboard(props: Partial<ComponentProps<typeof PlantLeaderboard>>) {
  return (
    <PlantLeaderboard
      plants={[]}
      loading={false}
      snoozesByPlantId={new Map()}
      wateringReportsByPlantId={new Map()}
      uncalibratedDeviceIds={new Set()}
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

describe('PlantLeaderboard', () => {
  it('shows loading skeletons while loading', () => {
    renderWithProviders(<Leaderboard plants={[]} loading />);
    expect(screen.queryByText('Monstera')).not.toBeInTheDocument();
  });

  it('renders plant rows when data is loaded', () => {
    renderWithProviders(
      <Leaderboard plants={[buildPlant({ name: 'Monstera' })]} loading={false} />,
    );
    expect(screen.getByText('Monstera')).toBeInTheDocument();
  });

  it('uses the Storage thumbnail URL for plant photos', () => {
    renderWithProviders(
      <Leaderboard
        plants={[
          buildPlant({
            name: 'Monstera',
            image_url:
              'https://x.supabase.co/storage/v1/object/public/plant-images/user/abc.jpg',
          }),
        ]}
        loading={false}
      />,
    );

    expect(screen.getByRole('img', { name: 'Monstera' })).toHaveAttribute(
      'src',
      'https://x.supabase.co/storage/v1/object/public/plant-images/user/abc_thumb.jpg',
    );
  });

  it('shows empty state with action', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();

    renderWithProviders(
      <Leaderboard
        plants={[]}
        loading={false}
        emptyState={{
          title: 'No plants yet',
          actionLabel: 'Add first plant',
          onAction,
        }}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Add first plant' }));
    expect(onAction).toHaveBeenCalled();
  });

  it('calls onPlantClick when a row is clicked', async () => {
    const user = userEvent.setup();
    const plant = buildPlant({ id: 5, name: 'Fern' });
    const onPlantClick = vi.fn();

    renderWithProviders(
      <Leaderboard plants={[plant]} loading={false} onPlantClick={onPlantClick} />,
    );

    await user.click(screen.getByText('Fern'));
    expect(onPlantClick).toHaveBeenCalledWith(plant);
    expect(onPlantClick).toHaveBeenCalledTimes(1);
  });

  it.each(['{Enter}', ' '])('opens the plant from the keyboard with "%s"', async (key) => {
    const user = userEvent.setup();
    const plant = buildPlant({ id: 5, name: 'Fern' });
    const onPlantClick = vi.fn();

    renderWithProviders(
      <Leaderboard plants={[plant]} loading={false} onPlantClick={onPlantClick} />,
    );

    await user.tab();
    expect(screen.getByRole('button', { name: 'Fern' })).toHaveFocus();
    await user.keyboard(key);

    expect(onPlantClick).toHaveBeenCalledWith(plant);
    expect(onPlantClick).toHaveBeenCalledTimes(1);
  });

  it('does not offer a button when rows cannot be opened', () => {
    renderWithProviders(
      <Leaderboard plants={[buildPlant({ name: 'Fern' })]} loading={false} />,
    );

    expect(screen.getByText('Fern')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('colours the moisture bar from the plant statuses', () => {
    renderWithProviders(
      <Leaderboard plants={[buildPlant({ statuses: ['WATERING_NEEDED'] })]} loading={false} />,
    );

    expect(screen.getByTestId('humidity-bar')).toHaveAttribute('data-bar-color', WATERING_COLOR);
  });

  it('uses status bar color regardless of missing humidity or threshold', () => {
    renderWithProviders(
      <Leaderboard
        plants={[
          buildPlant({ statuses: ['OFFLINE'], humidityPercent: null, threshold: 30 }),
          buildPlant({ statuses: ['HEALTHY'], humidityPercent: 40, threshold: null }),
        ]}
        loading={false}
      />,
    );

    const bars = screen.getAllByTestId('humidity-bar');
    expect(bars[0]).toHaveAttribute('data-bar-color', 'var(--stone-500)');
    expect(bars[1]).toHaveAttribute('data-bar-color', 'var(--green-500)');
  });

  it('shows the plant statuses', () => {
    renderWithProviders(
      <Leaderboard
        plants={[
          buildPlant({ id: 1, statuses: ['WATERING_NEEDED', 'RECHARGE_NEEDED'] }),
          buildPlant({ id: 2, statuses: ['HEALTHY'] }),
        ]}
        loading={false}
      />,
    );

    expect(screen.getByText('Needs water')).toBeInTheDocument();
    expect(screen.getByText('Needs recharge')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Healthy' })).toBeInTheDocument();
  });

  it('does not render list rank numbers', () => {
    renderWithProviders(
      <Leaderboard
        plants={[
          buildPlant({ id: 1, name: 'Fern' }),
          buildPlant({ id: 2, name: 'Pothos' }),
        ]}
        loading={false}
      />,
    );

    expect(screen.queryByText('1')).not.toBeInTheDocument();
    expect(screen.queryByText('2')).not.toBeInTheDocument();
  });

  it('emphasizes last-seen time when the reading is stale', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-07-22T12:00:00.000Z'));

      renderWithProviders(
        <Leaderboard
          plants={[
            buildPlant({
              id: 1,
              name: 'Fresh',
              statuses: ['HEALTHY'],
              lastMeasuredAt: '2026-07-22T11:00:00.000Z',
              sleepDurationSeconds: 28_800,
            }),
            buildPlant({
              id: 2,
              name: 'Stale',
              statuses: ['HEALTHY'],
              lastMeasuredAt: '2026-07-22T02:00:00.000Z',
              sleepDurationSeconds: 28_800,
            }),
            buildPlant({
              id: 3,
              name: 'Offline plant',
              statuses: ['OFFLINE'],
              lastMeasuredAt: '2026-07-22T11:30:00.000Z',
              sleepDurationSeconds: 28_800,
            }),
          ]}
          loading={false}
        />,
      );

      expect(screen.getByText('1h ago')).not.toHaveClass('leaderboard-time--stale');
      expect(screen.getByText('10h ago')).toHaveClass('leaderboard-time--stale');
      expect(screen.getByText('30m ago')).toHaveClass('leaderboard-time--stale');
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows battery percent below the plant name', () => {
    renderWithProviders(
      <Leaderboard
        plants={[buildPlant({ batteryPercent: 42 })]}
        loading={false}
      />,
    );

    expect(screen.getByText('42%')).toBeInTheDocument();
  });

  it('shows the full snooze label instead of an icon-only chip', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(NOW);

      renderWithProviders(
        <Leaderboard
          plants={[buildPlant({ id: 3, name: 'Fern' })]}
          loading={false}
          snoozesByPlantId={new Map([[3, remindedLater]])}
        />,
      );

      expect(screen.getByText('Snoozed · 23h left')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    ['its time has passed', { ...remindedLater, snoozedUntil: '2026-07-22T11:30:00.000Z' }],
    ['it comes from a reported watering', { ...remindedLater, reason: 'watered' as const }],
  ])('does not show a snooze when %s', (_case, snooze) => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW.getTime());
    renderWithProviders(
      <Leaderboard plants={[buildPlant({ id: 3, name: 'Fern' })]} snoozesByPlantId={new Map([[3, snooze]])} />,
    );

    expect(screen.queryByText(/Snoozed/)).not.toBeInTheDocument();
  });

  it('lets the person say that they watered a thirsty plant, without opening it', async () => {
    const user = userEvent.setup();
    const plant = buildPlant({ id: 3, name: 'Fern', statuses: ['WATERING_NEEDED'] });
    const onMarkAsWatered = vi.fn();
    const onPlantClick = vi.fn();
    renderWithProviders(
      <Leaderboard plants={[plant]} onMarkAsWatered={onMarkAsWatered} onPlantClick={onPlantClick} />,
    );

    await user.click(screen.getByRole('button', { name: 'I watered it: Fern' }));

    expect(onMarkAsWatered).toHaveBeenCalledWith(plant);
    expect(onPlantClick).not.toHaveBeenCalled();
  });

  it('takes back a reported watering', async () => {
    const user = userEvent.setup();
    const onUnsnooze = vi.fn();
    renderWithProviders(
      <Leaderboard
        plants={[buildPlant({ id: 3, name: 'Fern', statuses: ['WATERING_NEEDED'] })]}
        wateringReportsByPlantId={new Map([[3, 'waiting']])}
        onUnsnooze={onUnsnooze}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Undo: Fern' }));

    expect(onUnsnooze).toHaveBeenCalledWith(3);
  });

  it('shows outdoor plant indicator next to the name', () => {
    renderWithProviders(
      <Leaderboard
        plants={[buildPlant({ name: 'Rosemary', is_outdoor: true })]}
        loading={false}
      />,
    );

    expect(screen.getByLabelText('Outdoor plant')).toBeInTheDocument();
  });

  it('does not show outdoor indicator for indoor plants', () => {
    renderWithProviders(
      <Leaderboard
        plants={[buildPlant({ name: 'Fern', is_outdoor: false })]}
        loading={false}
      />,
    );

    expect(screen.queryByLabelText('Outdoor plant')).not.toBeInTheDocument();
  });

  it('calls onUnsnooze without opening the plant when remove snooze is clicked', async () => {
    const user = userEvent.setup();
    const onUnsnooze = vi.fn();
    const onPlantClick = vi.fn();
    const plant = buildPlant({ id: 3, name: 'Fern' });
    vi.spyOn(Date, 'now').mockReturnValue(NOW.getTime());

    renderWithProviders(
      <Leaderboard
        plants={[plant]}
        loading={false}
        snoozesByPlantId={new Map([[3, remindedLater]])}
        onUnsnooze={onUnsnooze}
        onPlantClick={onPlantClick}
      />,
    );

    await user.click(screen.getByLabelText('Remove snooze'));

    expect(onUnsnooze).toHaveBeenCalledWith(3);
    expect(onPlantClick).not.toHaveBeenCalled();
  });

  it('explains a silent sensor in the plant row, without opening the plant', async () => {
    const user = userEvent.setup();
    const onShowRestartHelp = vi.fn();
    const onPlantClick = vi.fn();
    const plant = buildPlant({ id: 3, name: 'Limone', deviceId: 8, statuses: ['OFFLINE'], lastMeasuredAt: null });

    renderWithProviders(
      <Leaderboard plants={[plant]} onShowRestartHelp={onShowRestartHelp} onPlantClick={onPlantClick} />,
    );

    await user.click(screen.getByRole('button', { name: 'Show me how: Limone' }));

    expect(onShowRestartHelp).toHaveBeenCalledWith(plant);
    expect(onPlantClick).not.toHaveBeenCalled();
  });

  it('offers to calibrate a sensor that was never calibrated', async () => {
    const user = userEvent.setup();
    const onCalibrateSensor = vi.fn();
    const plant = buildPlant({ id: 4, name: 'Calathea', deviceId: 9, statuses: ['HEALTHY'] });

    renderWithProviders(
      <Leaderboard plants={[plant]} uncalibratedDeviceIds={new Set([9])} onCalibrateSensor={onCalibrateSensor} />,
    );

    await user.click(screen.getByRole('button', { name: 'Calibrate: Calathea' }));

    expect(onCalibrateSensor).toHaveBeenCalledWith(9);
  });

  it('says nothing about a calibrated sensor that is working', () => {
    const plant = buildPlant({ id: 5, name: 'Ficus', deviceId: 10, statuses: ['HEALTHY'] });

    renderWithProviders(<Leaderboard plants={[plant]} uncalibratedDeviceIds={new Set([99])} />);

    expect(screen.queryByRole('button', { name: /Calibrate/ })).not.toBeInTheDocument();
  });
});
