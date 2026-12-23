import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import ConnectStep from './ConnectStep';

vi.mock('@/assets/wifi-portal-home.png', () => ({ default: 'wifi-portal-home.png' }));
vi.mock('@/assets/wifi-portal-configure.png', () => ({ default: 'wifi-portal-configure.png' }));

const pairing = {
  tokenId: 'token-1',
  bundle: 'setup-code-abc',
  expiresAt: '2026-07-06T14:00:00Z',
};

describe('ConnectStep', () => {
  it('shows every instruction and the code on one screen', () => {
    renderWithProviders(<ConnectStep pairing={pairing} loading={false} onGenerate={vi.fn()} />);

    expect(screen.getByText(/Everything you need is on this screen/)).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      '1. Twist the cap a little to the left, then lift it off.',
      '2. Press Restart, the small button on the side of the sensor.',
      '3. Wait for three green flashes. No flashes? Charge it, then press Restart again.',
      '4. Join the Wi-Fi called Plantir-Device-Setup. A page opens by itself. If it does not, open 192.168.4.1.',
    ]);
    expect(screen.getByText(/On that page, tap Configure WiFi/)).toBeInTheDocument();
    expect(screen.getByText('setup-code-abc')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy the code' })).toBeInTheDocument();
    expect(screen.getByText(/^Works until /)).toBeInTheDocument();
  });

  it('shows pictures of the sensor page on request', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ConnectStep pairing={pairing} loading={false} onGenerate={vi.fn()} />);

    const toggle = screen.getByRole('button', { name: 'See what that page looks like' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByAltText('WiFi portal home screen')).toBeInTheDocument();
    expect(screen.getByAltText('WiFi portal configure screen')).toBeInTheDocument();
  });

  it('shows that the code is being made', () => {
    renderWithProviders(<ConnectStep pairing={null} loading onGenerate={vi.fn()} />);

    expect(screen.getByText('Making the setup code…')).toBeInTheDocument();
  });

  it('offers to make a code when there is none', async () => {
    const user = userEvent.setup();
    const onGenerate = vi.fn();
    renderWithProviders(<ConnectStep pairing={null} loading={false} onGenerate={onGenerate} />);

    await user.click(screen.getByRole('button', { name: 'Make a setup code' }));

    expect(onGenerate).toHaveBeenCalledTimes(1);
  });
});
