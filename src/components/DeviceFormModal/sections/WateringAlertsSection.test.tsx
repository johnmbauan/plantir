import { describe, it, expect, vi } from 'vitest';
import { renderWithProviders, screen } from '@/test/render';
import WateringAlertsSection from './WateringAlertsSection';

describe('WateringAlertsSection', () => {
  it('renders threshold value and description', () => {
    renderWithProviders(
      <WateringAlertsSection
        threshold={25}
        validation={{}}
        onThresholdChange={vi.fn()}
      />,
    );

    expect(screen.getByText('Watering alerts')).toBeInTheDocument();
    expect(screen.getByText('25%')).toBeInTheDocument();
    expect(screen.getByText(/Alert when moisture drops below/i)).toBeInTheDocument();
  });

  it('names the slider after what it sets and shows its scale under it', () => {
    renderWithProviders(
      <WateringAlertsSection
        threshold={25}
        validation={{}}
        onThresholdChange={vi.fn()}
      />,
    );

    expect(screen.getByRole('slider', { name: 'Alert when moisture drops below this value' })).toHaveAttribute('aria-valuenow', '25');
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('shows validation error when threshold is invalid', () => {
    renderWithProviders(
      <WateringAlertsSection
        threshold={25}
        validation={{ threshold: 'Threshold must be between 0 and 100' }}
        onThresholdChange={vi.fn()}
      />,
    );

    expect(screen.getByText('Threshold must be between 0 and 100')).toBeInTheDocument();
  });

  it('shows suggested threshold from species when available', () => {
    renderWithProviders(
      <WateringAlertsSection
        threshold={42}
        recommendedThreshold={42}
        validation={{}}
        onThresholdChange={vi.fn()}
      />,
    );

    expect(screen.getByText('Suggested from species: 42%')).toBeInTheDocument();
  });
});
