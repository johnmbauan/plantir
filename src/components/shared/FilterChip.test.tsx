import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import FilterChip from '@/components/shared/FilterChip';

describe('FilterChip', () => {
  const defaultProps = {
    icon: <span>🌿</span>,
    label: 'healthy',
    variant: 'healthy' as const,
    onClick: vi.fn(),
  };

  it('renders the label', () => {
    renderWithProviders(<FilterChip {...defaultProps} />);
    expect(screen.getByText('healthy')).toBeInTheDocument();
  });

  it('renders the icon', () => {
    renderWithProviders(<FilterChip {...defaultProps} />);
    expect(screen.getByText('🌿')).toBeInTheDocument();
  });

  it('applies the variant modifier class', () => {
    renderWithProviders(<FilterChip {...defaultProps} variant="watering" />);
    expect(screen.getByRole('button')).toHaveClass('filter-chip--watering');
  });

  it('is a plain label, not a button, when onClick is omitted', () => {
    renderWithProviders(
      <FilterChip icon={<span>🌿</span>} label="Healthy" variant="healthy" />,
    );

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('Healthy')).toBeInTheDocument();
  });

  it('keeps clickable chips in the tab order', () => {
    renderWithProviders(<FilterChip {...defaultProps} />);
    expect(screen.getByRole('button')).not.toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('button')).not.toHaveClass('filter-chip--static');
  });

  it('names a static icon-only chip for screen readers', () => {
    renderWithProviders(
      <FilterChip icon={<span>🌿</span>} label="Healthy" variant="healthy" iconOnly />,
    );

    const chip = screen.getByRole('img', { name: 'Healthy' });
    expect(chip).toHaveClass('filter-chip--static');
    expect(chip).toHaveClass('filter-chip--icon-only');
    expect(chip).toHaveClass('filter-chip--expand-label');
  });

  it('adds the icon-only modifier class when iconOnly=true', () => {
    renderWithProviders(<FilterChip {...defaultProps} iconOnly />);
    expect(screen.getByRole('button')).toHaveClass('filter-chip--icon-only');
  });

  it('adds the expand-label class by default when iconOnly', () => {
    renderWithProviders(<FilterChip {...defaultProps} iconOnly />);
    expect(screen.getByRole('button')).toHaveClass('filter-chip--expand-label');
  });

  it('omits the expand-label class when expandLabel=false', () => {
    renderWithProviders(<FilterChip {...defaultProps} iconOnly expandLabel={false} />);
    expect(screen.getByRole('button')).toHaveClass('filter-chip--icon-only');
    expect(screen.getByRole('button')).not.toHaveClass('filter-chip--expand-label');
  });

  it('keeps the label available as aria-label when iconOnly', () => {
    renderWithProviders(<FilterChip {...defaultProps} iconOnly />);
    expect(screen.getByRole('button', { name: 'healthy' })).toBeInTheDocument();
  });

  it.each(['calibration', 'edit', 'danger'] as const)('applies the %s variant class', (variant) => {
    renderWithProviders(<FilterChip {...defaultProps} variant={variant} />);
    expect(screen.getByRole('button')).toHaveClass(`filter-chip--${variant}`);
  });

  it('calls onClick when the button is clicked', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    renderWithProviders(<FilterChip {...defaultProps} onClick={onClick} />);
    await user.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
