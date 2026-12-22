import { describe, it, expect, vi, afterEach } from 'vitest';
import { act } from '@testing-library/react';
import { renderWithProviders, screen } from '@/test/render';
import ListeningTimeLeft from './ListeningTimeLeft';

const NOW = Date.parse('2026-07-06T12:00:00Z');

describe('ListeningTimeLeft', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('says nothing before the sensor starts listening', () => {
    renderWithProviders(<ListeningTimeLeft listeningStartedAt={null} />);

    expect(screen.queryByText(/The sensor listens/)).not.toBeInTheDocument();
  });

  it('shows the minutes and seconds left of the two minutes', () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);

    renderWithProviders(<ListeningTimeLeft listeningStartedAt={NOW - 48_000} />);

    expect(screen.getByText('The sensor listens for 2 minutes. 1:12 left.')).toBeInTheDocument();
  });

  it('counts down every second', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    renderWithProviders(<ListeningTimeLeft listeningStartedAt={NOW - 115_000} />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    expect(screen.getByText('The sensor listens for 2 minutes. 0:04 left.')).toBeInTheDocument();
  });

  it('stops at zero once the two minutes are over', () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);

    renderWithProviders(<ListeningTimeLeft listeningStartedAt={NOW - 300_000} />);

    expect(screen.getByText('The sensor listens for 2 minutes. 0:00 left.')).toBeInTheDocument();
  });
});
