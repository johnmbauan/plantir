import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import PrepareStep from './PrepareStep';

const plantOptions = [
  { value: '1', label: 'Monstera' },
  { value: '2', label: 'Ficus' },
];

describe('PrepareStep', () => {
  it('says what setup does, without sending the person to a computer, since setup is made for phones', () => {
    renderWithProviders(
      <PrepareStep plantOptions={plantOptions} plantId={null} onPlantChange={vi.fn()} />,
    );

    expect(screen.getByText(/registering a Plantir moisture sensor/i)).toBeInTheDocument();
    expect(screen.queryByText(/PC or laptop/i)).not.toBeInTheDocument();
  });

  it('offers to enter a serial number by hand', async () => {
    const user = userEvent.setup();
    const onUseSerialNumber = vi.fn();
    renderWithProviders(
      <PrepareStep plantOptions={plantOptions} plantId={null} onPlantChange={vi.fn()} onUseSerialNumber={onUseSerialNumber} />,
    );

    await user.click(screen.getByRole('button', { name: 'I already have a serial number' }));

    expect(onUseSerialNumber).toHaveBeenCalledTimes(1);
  });

  it('has no way to enter a serial number when nobody handles it', () => {
    renderWithProviders(
      <PrepareStep plantOptions={plantOptions} plantId={null} onPlantChange={vi.fn()} />,
    );

    expect(screen.queryByRole('button', { name: 'I already have a serial number' })).not.toBeInTheDocument();
  });

  it('renders intro text and plant selector', () => {
    renderWithProviders(
      <PrepareStep plantOptions={plantOptions} plantId={null} onPlantChange={vi.fn()} />,
    );

    expect(screen.getByText(/registering a Plantir moisture sensor/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Choose a plant')).toBeInTheDocument();
  });

  it('shows helper text for plants that already have a device', () => {
    renderWithProviders(
      <PrepareStep
        plantOptions={[
          { value: '1', label: 'Monstera', hasDevice: true },
          { value: '2', label: 'Ficus', hasDevice: false },
        ]}
        plantId={null}
        onPlantChange={vi.fn()}
      />,
    );

    expect(
      screen.getByText('Plants that already have a sensor assigned are disabled.'),
    ).toBeInTheDocument();
  });

  it('reflects selected plant in the selector', () => {
    renderWithProviders(
      <PrepareStep plantOptions={plantOptions} plantId="1" onPlantChange={vi.fn()} />,
    );

    expect(screen.getByRole('textbox')).toHaveValue('Monstera');
  });
});
