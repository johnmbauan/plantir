import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent } from '@testing-library/react';
import { renderWithProviders, screen } from '@/test/render';
import MoistureChart from './MoistureChart';
import { getRangeTimeSpan } from './moistureChartUtils';

const NOW = Date.parse('2026-07-15T00:00:00Z');
const span = getRangeTimeSpan('14d', NOW);
const points = [
  { value: 60, createdAt: '2026-07-01T00:00:00Z' },
  { value: 42.4, createdAt: '2026-07-08T00:00:00Z' },
  { value: 17, createdAt: '2026-07-15T00:00:00Z' },
];

function renderChart(changes: Partial<Parameters<typeof MoistureChart>[0]> = {}) {
  return renderWithProviders(
    <MoistureChart
      points={points}
      span={span}
      days={14}
      threshold={28}
      speciesRange={{ speciesName: 'Basil', min: 20, max: 60 }}
      wateringTimes={['2026-07-04T00:00:00Z']}
      {...changes}
    />,
  );
}

describe('MoistureChart', () => {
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

  it('describes the chart for screen readers', () => {
    renderChart();

    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Moisture over the last 14 days, on a scale from 0 to 100%. Now 17%. The plant needs water below 28%.',
    );
  });

  it('leaves out the alert line when the plant has none', () => {
    renderChart({ threshold: null });

    expect(screen.queryByTestId('moisture-threshold')).not.toBeInTheDocument();
    expect(screen.queryByText(/Water below/)).not.toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Moisture over the last 14 days, on a scale from 0 to 100%. Now 17%.',
    );
  });

  it('draws the readings on a fixed scale across the days shown', () => {
    renderChart();

    expect(screen.getByTestId('moisture-line')).toHaveAttribute('points', '0,40 50,57.6 100,83');
    expect(screen.getByTestId('moisture-threshold')).toHaveAttribute('y1', '72');
  });

  it('shows the alert line, the range for the species, the latest reading and each watering', () => {
    renderChart();

    expect(screen.getByText('Water below 28%')).toBeInTheDocument();
    expect(screen.getByText('Good for Basil: 20 to 60%')).toBeInTheDocument();
    expect(screen.getByText('17% now')).toBeInTheDocument();
    expect(screen.getAllByTestId('moisture-watering-line')).toHaveLength(1);
    expect(screen.getByText('Watered')).toBeInTheDocument();
  });

  it('leaves out the species range and the watering legend when there are none', () => {
    renderChart({ speciesRange: null, wateringTimes: [] });

    expect(screen.queryByText(/Good for/)).not.toBeInTheDocument();
    expect(screen.queryByText('Watered')).not.toBeInTheDocument();
    expect(screen.queryByTestId('moisture-species-range')).not.toBeInTheDocument();
  });

  it('shows five dates, from the start to the end of the days shown', () => {
    renderChart();

    const dates = screen.getAllByText(/^\d+ Jul$/).map((date) => date.textContent);
    expect(dates).toEqual(['1 Jul', '4 Jul', '8 Jul', '11 Jul', '15 Jul']);
  });

  it('shows the nearest reading while the pointer is over the chart', () => {
    renderChart();
    const plot = screen.getByTestId('moisture-plot');
    vi.spyOn(plot, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 200 } as DOMRect);

    fireEvent.pointerMove(plot, { clientX: 105 });
    expect(screen.getByText('42%, 8 Jul, 00:00')).toBeInTheDocument();

    fireEvent.pointerLeave(plot);
    expect(screen.queryByText('42%, 8 Jul, 00:00')).not.toBeInTheDocument();
  });
});
