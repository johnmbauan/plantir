import type { ComponentProps } from 'react';
import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import { buildPlant } from '@/test/builders/plant';
import type { PlantSnooze } from '@/types';
import PlantList from './PlantList';

/** Renders the list for plants whose reminders are all running, unless a case says otherwise. */
function List(props: Partial<ComponentProps<typeof PlantList>>) {
  return (
    <PlantList
      plants={[]}
      loading={false}
      snoozesByPlantId={new Map()}
      wateringReportsByPlantId={new Map()}
      calibrationDueByDeviceId={new Map()}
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

describe('PlantList', () => {
  it('shows loading skeletons while loading', () => {
    renderWithProviders(<List plants={[]} loading />);
    expect(screen.queryByText('Monstera')).not.toBeInTheDocument();
  });

  it('renders plant rows when data is loaded', () => {
    renderWithProviders(
      <List plants={[buildPlant({ name: 'Monstera' })]} loading={false} />,
    );
    expect(screen.getByText('Monstera')).toBeInTheDocument();
  });

  it('shows empty state with action', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();

    renderWithProviders(
      <List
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
      <List plants={[plant]} loading={false} onPlantClick={onPlantClick} />,
    );

    await user.click(screen.getByText('Fern'));
    expect(onPlantClick).toHaveBeenCalledWith(plant);
    expect(onPlantClick).toHaveBeenCalledTimes(1);
  });

  it('does not render list rank numbers', () => {
    renderWithProviders(
      <List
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

  it('shows the full snooze label instead of an icon-only chip', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(NOW);

      renderWithProviders(
        <List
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

  it('takes back a reported watering', async () => {
    const user = userEvent.setup();
    const onUnsnooze = vi.fn();
    renderWithProviders(
      <List
        plants={[buildPlant({ id: 3, name: 'Fern', statuses: ['WATERING_NEEDED'] })]}
        wateringReportsByPlantId={new Map([[3, 'waiting']])}
        onUnsnooze={onUnsnooze}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Undo: Fern' }));

    expect(onUnsnooze).toHaveBeenCalledWith(3);
  });

  it('offers to calibrate a sensor that was never calibrated', async () => {
    const user = userEvent.setup();
    const onCalibrateSensor = vi.fn();
    const plant = buildPlant({ id: 4, name: 'Calathea', deviceId: 9, statuses: ['HEALTHY'] });

    renderWithProviders(
      <List plants={[plant]} calibrationDueByDeviceId={new Map([[9, 'never']])} onCalibrateSensor={onCalibrateSensor} />,
    );

    await user.click(screen.getByRole('button', { name: 'Calibrate: Calathea' }));

    expect(onCalibrateSensor).toHaveBeenCalledWith(9);
  });

  it('says nothing about a calibrated sensor that is working', () => {
    const plant = buildPlant({ id: 5, name: 'Ficus', deviceId: 10, statuses: ['HEALTHY'] });

    renderWithProviders(<List plants={[plant]} calibrationDueByDeviceId={new Map([[99, 'never']])} />);

    expect(screen.queryByRole('button', { name: /Calibrate/ })).not.toBeInTheDocument();
  });

  it('asks to calibrate again only the sensor whose calibration is a year old', () => {
    const plants = [
      buildPlant({ id: 6, name: 'Felce', deviceId: 11, statuses: ['HEALTHY'] }),
      buildPlant({ id: 7, name: 'Salvia', deviceId: null, statuses: ['NO_SENSOR'] }),
    ];

    renderWithProviders(<List plants={plants} calibrationDueByDeviceId={new Map([[11, 'expired']])} />);

    expect(screen.getByText(/last calibrated more than a year ago/)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Calibrate/ })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Calibrate: Felce' })).toBeInTheDocument();
  });
});
