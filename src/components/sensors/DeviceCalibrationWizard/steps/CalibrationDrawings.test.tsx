import { describe, it, expect } from 'vitest';
import { renderWithProviders, screen } from '@/test/render';
import { SensorInAirDrawing, SensorInWaterDrawing } from './CalibrationDrawings';

describe('SensorInWaterDrawing', () => {
  it('describes the sensor in the glass for screen readers', () => {
    renderWithProviders(<SensorInWaterDrawing />);

    expect(
      screen.getByRole('img', {
        name: "Drawing: the sensor's black tip in a glass of water, with the white line just under the surface",
      }),
    ).toBeInTheDocument();
  });

  it('labels the white line on one line of the drawing per line of text', () => {
    renderWithProviders(<SensorInWaterDrawing />);

    expect(screen.getByText('White line')).toBeInTheDocument();
    expect(screen.getByText('just under')).toBeInTheDocument();
    expect(screen.getByText('the surface')).toBeInTheDocument();
  });
});

describe('SensorInAirDrawing', () => {
  it('describes the sensor held in open air and labels the tip', () => {
    renderWithProviders(<SensorInAirDrawing />);

    expect(
      screen.getByRole('img', { name: 'Drawing: the sensor held up, with its black tip in open air' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Black tip')).toBeInTheDocument();
    expect(screen.getByText('in open air')).toBeInTheDocument();
  });
});
