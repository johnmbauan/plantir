import { describe, it, expect } from 'vitest';
import { renderWithProviders, screen } from '@/test/render';
import CalibrationExpiredPrompt from './CalibrationExpiredPrompt';

describe('CalibrationExpiredPrompt', () => {
  it('says that the calibration window has ended', () => {
    renderWithProviders(<CalibrationExpiredPrompt />);

    expect(
      screen.getByText(
        "The sensor's calibration window has ended after 2 minutes. Restart calibration to try again.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
