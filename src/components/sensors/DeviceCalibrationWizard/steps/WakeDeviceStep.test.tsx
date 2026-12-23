import { describe, it, expect } from 'vitest';
import { renderWithProviders, screen } from '@/test/render';
import WakeDeviceStep from './WakeDeviceStep';

const WAKE_INSTRUCTION =
  'Slightly twist the cap counter-clockwise, then pull it up. Press the Restart button on your Plantir sensor to wake it up. After you press it, the chip inside the Plantir sensor will light a green LED three times in a row. Then put the cap back on.';

describe('WakeDeviceStep', () => {
  it('shows waiting state while waiting for the device', () => {
    renderWithProviders(<WakeDeviceStep calibrationExpired={false} timedOut={false} />);

    expect(screen.getByText('Wake the sensor')).toBeInTheDocument();
    expect(screen.getByText('Restart').parentElement?.textContent).toBe(WAKE_INSTRUCTION);
    expect(screen.getByText('Waiting for the sensor to connect…')).toBeInTheDocument();
  });

  it('explains a sensor that never woke up', () => {
    renderWithProviders(<WakeDeviceStep calibrationExpired={false} timedOut />);

    expect(screen.getByText('Restart').parentElement?.textContent).toBe(WAKE_INSTRUCTION);
    expect(
      screen.getByText(
        'No reading received. Make sure you pressed the restart button and the sensor connected to Wi-Fi.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('Waiting for the sensor to connect…')).not.toBeInTheDocument();
  });

  it('shows expired prompt when calibration window ended', () => {
    renderWithProviders(<WakeDeviceStep calibrationExpired timedOut={false} />);

    expect(
      screen.getByText("The sensor's calibration window has ended after 2 minutes. Restart calibration to try again."),
    ).toBeInTheDocument();
  });
});
