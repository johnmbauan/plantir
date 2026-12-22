import { describe, it, expect } from 'vitest';
import { renderWithProviders, screen } from '@/test/render';
import ReadingStep from './ReadingStep';

const quietStep = {
  lastReading: null,
  listeningStartedAt: null,
  calibrationExpired: false,
  timedOut: false,
  countdownKey: 0,
  saving: false,
};

describe('ReadingStep', () => {
  it('shows the sensor in open air for the dry reading', () => {
    renderWithProviders(<ReadingStep target="dry" {...quietStep} />);

    expect(screen.getByRole('img', { name: /black tip in open air/ })).toBeInTheDocument();
    expect(screen.getByText(/Hold the black tip in open air/)).toBeInTheDocument();
    expect(screen.getByText('Waiting for the first reading…')).toBeInTheDocument();
  });

  it('shows the sensor in the glass for the wet reading', () => {
    renderWithProviders(<ReadingStep target="wet" {...quietStep} />);

    expect(screen.getByRole('img', { name: /in a glass of water/ })).toBeInTheDocument();
    expect(screen.getByText(/Lower the black tip into the glass/)).toBeInTheDocument();
  });

  it('shows the last reading and the time the sensor has left', () => {
    renderWithProviders(
      <ReadingStep
        target="dry"
        {...quietStep}
        lastReading={{ rawValue: 512, receivedAt: Date.now() }}
        listeningStartedAt={Date.now()}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent(/The tip reads as damp/);
    expect(screen.getByText('The sensor listens for 2 minutes. 2:00 left.')).toBeInTheDocument();
  });

  it('explains a dry reading that never came', () => {
    renderWithProviders(<ReadingStep target="dry" {...quietStep} timedOut />);

    expect(screen.getByText(/Make sure you pressed the restart button/)).toBeInTheDocument();
    expect(screen.queryByTestId('last-reading')).not.toBeInTheDocument();
  });

  it('explains a wet reading that never came', () => {
    renderWithProviders(<ReadingStep target="wet" {...quietStep} timedOut />);

    expect(screen.getByText(/Make sure the sensor is submerged correctly/)).toBeInTheDocument();
  });

  it('shows that the calibration is being saved', () => {
    renderWithProviders(<ReadingStep target="wet" {...quietStep} saving />);

    expect(screen.getByText('Saving calibration…')).toBeInTheDocument();
    expect(screen.queryByTestId('last-reading')).not.toBeInTheDocument();
  });

  it('says that the sensor stopped listening', () => {
    renderWithProviders(<ReadingStep target="wet" {...quietStep} calibrationExpired />);

    expect(screen.getByText(/calibration window has ended after 2 minutes/)).toBeInTheDocument();
    expect(screen.queryByTestId('last-reading')).not.toBeInTheDocument();
  });
});
