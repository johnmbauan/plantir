import { describe, it, expect, vi, afterEach } from 'vitest';
import { act } from '@testing-library/react';
import { renderWithProviders, screen } from '@/test/render';
import LastReadingCard from './LastReadingCard';

const NOW = Date.parse('2026-07-06T12:00:00Z');

function receivedJustNow(rawValue: number) {
  return { rawValue, receivedAt: Date.now() };
}

describe('LastReadingCard', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('waits for the first reading and counts down to it', () => {
    renderWithProviders(<LastReadingCard target="wet" lastReading={null} countdownKey={0} />);

    expect(screen.getByText('Waiting for the first reading…')).toBeInTheDocument();
    expect(screen.getByText('Next reading in 10 seconds')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('asks to lower the sensor when it is only partly in the water', () => {
    renderWithProviders(<LastReadingCard target="wet" lastReading={receivedJustNow(1450)} countdownKey={1} />);

    expect(screen.getByText('Last reading, just now')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Only partly in the water. Lower it a little more.');
  });

  it('asks to raise the sensor when it is too deep', () => {
    renderWithProviders(<LastReadingCard target="wet" lastReading={receivedJustNow(320)} countdownKey={1} />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Too deep. Raise it until the white line is just under the surface.',
    );
  });

  it('asks to dry the tip when the dry reading is damp', () => {
    renderWithProviders(<LastReadingCard target="dry" lastReading={receivedJustNow(512)} countdownKey={1} />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'The tip reads as damp. Dry it, then hold it in open air, away from your hand.',
    );
  });

  it('asks to hold still when the dry reading is drier than open air', () => {
    renderWithProviders(<LastReadingCard target="dry" lastReading={receivedJustNow(3500)} countdownKey={1} />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'That reading is drier than open air. Hold the tip still and wait for the next reading.',
    );
  });

  it('shows no hint for a reading inside the accepted range', () => {
    renderWithProviders(<LastReadingCard target="wet" lastReading={receivedJustNow(950)} countdownKey={1} />);

    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('places the reading on the gauge and marks the end the step is waiting for', () => {
    renderWithProviders(<LastReadingCard target="wet" lastReading={receivedJustNow(1800)} countdownKey={1} />);

    expect(screen.getByRole('img', { name: 'Last reading: 50% of the way from air to water' })).toBeInTheDocument();
    expect(screen.getByTestId('reading-gauge-marker')).toHaveStyle({ left: '50%' });
    expect(screen.getByText('In water')).toHaveAttribute('data-target', 'true');
    expect(screen.getByText('In air')).toHaveAttribute('data-target', 'false');
  });

  it('keeps counting how long ago the reading came', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    renderWithProviders(<LastReadingCard target="wet" lastReading={{ rawValue: 1450, receivedAt: NOW }} countdownKey={1} />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(screen.getByText('Last reading, 1 second ago')).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(screen.getByText('Last reading, 4 seconds ago')).toBeInTheDocument();
  });
});
