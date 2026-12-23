import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { buildPlant } from '@/test/builders/plant';
import { renderWithProviders, screen, within } from '@/test/render';
import SensorRestartHelpModal from './SensorRestartHelpModal';

describe('SensorRestartHelpModal', () => {
  it('starts with charging when the battery was low', async () => {
    const plant = buildPlant({ name: 'Limone', statuses: ['OFFLINE', 'RECHARGE_NEEDED'], batteryPercent: 8 });

    renderWithProviders(<SensorRestartHelpModal plant={plant} opened onClose={vi.fn()} />);

    const dialog = await screen.findByRole('dialog', { name: 'Wake up the sensor of Limone' });
    expect(within(dialog).getAllByRole('listitem').map((step) => step.textContent)).toEqual([
      'Charge the sensor. Its battery was at 8% when it went quiet.',
      'Twist the cap slightly counter-clockwise, then pull it up.',
      'Press the Restart button. The green light flashes three times.',
      'Put the cap back on. A new reading should show up within a few minutes.',
    ]);
    expect(within(dialog).getByText(/If you changed your Wi-Fi, set the sensor up again from Sensors/)).toBeInTheDocument();
  });

  it('leaves out charging when the battery was fine', async () => {
    const plant = buildPlant({ statuses: ['OFFLINE'], batteryPercent: 70 });

    renderWithProviders(<SensorRestartHelpModal plant={plant} opened onClose={vi.fn()} />);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(3);
  });

  it('closes when the person is done', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    renderWithProviders(<SensorRestartHelpModal plant={buildPlant()} opened onClose={onClose} />);
    await user.click(await screen.findByRole('button', { name: 'Done' }));

    expect(onClose).toHaveBeenCalled();
  });
});
