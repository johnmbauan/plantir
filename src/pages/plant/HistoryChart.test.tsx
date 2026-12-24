import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent } from '@testing-library/react';
import { renderWithProviders, screen } from '@/test/render';
import HistoryChart from './HistoryChart';
import { getRangeTimeSpan } from './historyChartUtils';

const NOW = Date.parse('2026-07-15T00:00:00Z');
const span = getRangeTimeSpan('14d', NOW);
const points = [
  { value: 60, createdAt: '2026-07-01T00:00:00Z' },
  { value: 42.4, createdAt: '2026-07-08T00:00:00Z' },
  { value: 17, createdAt: '2026-07-15T00:00:00Z' },
];

function renderChart(changes: Partial<Parameters<typeof HistoryChart>[0]> = {}) {
  return renderWithProviders(
    <HistoryChart
      variant="moisture"
      points={points}
      span={span}
      getAriaLabel={(latestPercent) => `Moisture chart, now ${latestPercent}%`}
      alertLine={{ value: 28, label: 'Water below 28%' }}
      goodRange={{ min: 20, max: 60, label: 'Good for Basil: 20 to 60%' }}
      wateringTimes={['2026-07-04T00:00:00Z']}
      {...changes}
    />,
  );
}

/** Moves the pointer over the plot, at the given distance from its left edge on a plot 200 pixels wide. */
function pointAt(clientX: number) {
  const plot = screen.getByTestId('history-chart-plot');
  vi.spyOn(plot, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 200 } as DOMRect);
  fireEvent.pointerMove(plot, { clientX });
  return plot;
}

describe('HistoryChart', () => {
  beforeEach(() => {
    vi.stubEnv('TZ', 'UTC');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('says so when there are no readings in the days shown', () => {
    renderChart({ points: [] });

    expect(screen.getByText('No readings in these days.')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('describes the chart for screen readers from the latest reading, rounded', () => {
    renderChart({ points: [{ value: 41.6, createdAt: '2026-07-14T00:00:00Z' }] });

    expect(screen.getByRole('img')).toHaveAccessibleName('Moisture chart, now 42%');
  });

  it('leaves out the alert line when there is none', () => {
    renderChart({ alertLine: null });

    expect(screen.queryByTestId('history-chart-alert-line')).not.toBeInTheDocument();
    expect(screen.queryByText(/Water below/)).not.toBeInTheDocument();
  });

  it('draws the readings on a fixed scale across the days shown', () => {
    renderChart();

    expect(screen.getByTestId('history-chart-line')).toHaveAttribute('points', '0,40 50,57.6 100,83');
    expect(screen.getByTestId('history-chart-alert-line')).toHaveAttribute('y1', '72');
  });

  it('shows the alert line, the good range, the latest reading and each watering', () => {
    renderChart();

    expect(screen.getByText('Water below 28%')).toBeInTheDocument();
    expect(screen.getByText('Good for Basil: 20 to 60%')).toBeInTheDocument();
    expect(screen.getByText('17% now')).toBeInTheDocument();
    expect(screen.getAllByTestId('history-chart-watering-line')).toHaveLength(1);
    expect(screen.getByText('Watered')).toBeInTheDocument();
  });

  it('leaves out the good range and the watering legend when there are none', () => {
    renderChart({ goodRange: undefined, wateringTimes: undefined });

    expect(screen.queryByText(/Good for/)).not.toBeInTheDocument();
    expect(screen.queryByText('Watered')).not.toBeInTheDocument();
    expect(screen.queryByTestId('history-chart-good-range')).not.toBeInTheDocument();
  });

  it('puts the label under the alert line, or above it when the line is near the bottom', () => {
    const { unmount } = renderChart();
    expect(screen.getByText('Water below 28%')).toHaveStyle({ top: 'calc(72% + 4px)' });
    unmount();

    renderChart({ alertLine: { value: 10, label: 'Charge below 10%' } });
    expect(screen.getByText('Charge below 10%')).toHaveStyle({ top: 'calc(90% - 22px)' });
  });

  it('puts the label of the latest reading under it, or above it when the reading is near the bottom', () => {
    const { unmount } = renderChart();
    expect(screen.getByText('17% now')).toHaveStyle({ top: 'calc(83% + 10px)' });
    unmount();

    renderChart({ points: [{ value: 8, createdAt: '2026-07-14T00:00:00Z' }] });
    expect(screen.getByText('8% now')).toHaveStyle({ top: 'calc(92% - 32px)' });
  });

  it('gives the battery chart its own look', () => {
    renderChart({ variant: 'battery' });

    expect(screen.getByTestId('history-chart')).toHaveClass('history-chart--battery');
  });

  it('shows five dates, from the start to the end of the days shown', () => {
    renderChart();

    const dates = screen.getAllByText(/^\d+ Jul$/).map((date) => date.textContent);
    expect(dates).toEqual(['1 Jul', '4 Jul', '8 Jul', '11 Jul', '15 Jul']);
  });

  it('shows the nearest reading while the pointer is over the chart', () => {
    renderChart();

    const plot = pointAt(105);
    expect(screen.getByText('42%, 8 Jul, 00:00')).toHaveStyle({ top: 'calc(57.6% - 40px)' });

    fireEvent.pointerLeave(plot);
    expect(screen.queryByText('42%, 8 Jul, 00:00')).not.toBeInTheDocument();
  });

  it('puts the tooltip under a reading near the top, so it stays inside the chart', () => {
    renderChart({ points: [{ value: 96, createdAt: '2026-07-08T00:00:00Z' }] });

    pointAt(100);

    expect(screen.getByText('96%, 8 Jul, 00:00')).toHaveStyle({ top: 'calc(4% + 14px)' });
  });
});
