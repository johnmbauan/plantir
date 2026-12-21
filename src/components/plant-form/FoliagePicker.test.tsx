import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, within } from '@/test/render';
import FoliagePicker from './FoliagePicker';

const defaultProps = {
  value: null,
  automaticShape: 'tall' as const,
  potDepthClass: null,
  disabled: false,
  onChange: vi.fn(),
};

describe('FoliagePicker', () => {
  it('offers the six drawings and an automatic choice that shows the drawing for the species', () => {
    renderWithProviders(<FoliagePicker {...defaultProps} />);

    expect(screen.getAllByRole('radio')).toHaveLength(7);
    const automatic = screen.getByRole('radio', { name: 'Automatic' });
    expect(automatic).toBeChecked();
    expect(within(automatic).getByTestId('foliage-tall')).toBeInTheDocument();
  });

  it('reports the drawing the person picks', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithProviders(<FoliagePicker {...defaultProps} onChange={onChange} />);

    await user.click(screen.getByRole('radio', { name: 'Cactus' }));

    expect(onChange).toHaveBeenCalledWith('cactus');
  });

  it('goes back to automatic', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithProviders(<FoliagePicker {...defaultProps} value="cactus" onChange={onChange} />);

    expect(screen.getByRole('radio', { name: 'Cactus' })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: 'Automatic' }));

    expect(onChange).toHaveBeenCalledWith(null);
  });
});
