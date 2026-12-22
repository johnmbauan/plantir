import { describe, it, expect, vi, afterEach } from 'vitest';
import { act } from '@testing-library/react';
import { renderWithProviders, screen } from '@/test/render';
import ReadingCountdownBar from './ReadingCountdownBar';

async function waitMilliseconds(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
}

describe('ReadingCountdownBar', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts with ten seconds until the next reading', () => {
    renderWithProviders(<ReadingCountdownBar />);
    expect(screen.getByText('Next reading in 10 seconds')).toBeInTheDocument();
  });

  it('counts down as time passes', async () => {
    vi.useFakeTimers();
    renderWithProviders(<ReadingCountdownBar />);

    await waitMilliseconds(4000);
    expect(screen.getByText('Next reading in 6 seconds')).toBeInTheDocument();

    await waitMilliseconds(5000);
    expect(screen.getByText('Next reading in 1 second')).toBeInTheDocument();
  });

  it('starts again when the next cycle begins', async () => {
    vi.useFakeTimers();
    renderWithProviders(<ReadingCountdownBar />);

    await waitMilliseconds(10_050);

    expect(screen.getByText('Next reading in 10 seconds')).toBeInTheDocument();
  });

  it('restarts the countdown when resetKey changes', async () => {
    vi.useFakeTimers();
    const { rerender } = renderWithProviders(<ReadingCountdownBar resetKey={0} />);
    await waitMilliseconds(5000);
    expect(screen.getByText('Next reading in 5 seconds')).toBeInTheDocument();

    rerender(<ReadingCountdownBar resetKey={1} />);

    expect(screen.getByText('Next reading in 10 seconds')).toBeInTheDocument();
  });
});
