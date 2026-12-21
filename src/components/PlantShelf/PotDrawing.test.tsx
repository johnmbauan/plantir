import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import PotDrawing from './PotDrawing';

describe('PotDrawing', () => {
  it('draws the plant, the soil, the alert line and the sensor', () => {
    render(<PotDrawing shape="tall" potDepthClass="medium" moisture={40} threshold={20} />);

    expect(screen.getByTestId('foliage-tall')).toBeInTheDocument();
    expect(screen.getByTestId('pot-wet-soil')).toBeInTheDocument();
    expect(screen.getByTestId('pot-alert-line')).toBeInTheDocument();
    expect(screen.getByTestId('pot-probe')).toBeInTheDocument();
  });

  describe('the wet soil', () => {
    const readY = (name: string) =>
      parseFloat(screen.getByTestId('pot-wet-soil').style.getPropertyValue(name));

    it('is higher when there is more moisture', () => {
      const { rerender } = render(<PotDrawing shape="tall" potDepthClass="medium" moisture={10} />);
      const dryY = readY('--wet-soil-y');
      rerender(<PotDrawing shape="tall" potDepthClass="medium" moisture={80} />);

      expect(readY('--wet-soil-y')).toBeLessThan(dryY);
    });

    it('starts from what the pot showed before', () => {
      render(<PotDrawing shape="tall" potDepthClass="medium" moisture={80} previousMoisture={10} />);

      expect(readY('--wet-soil-start-y')).toBeGreaterThan(readY('--wet-soil-y'));
    });

    it('does not move when the pot was not on screen before', () => {
      render(<PotDrawing shape="tall" potDepthClass="medium" moisture={80} />);

      expect(readY('--wet-soil-start-y')).toBe(readY('--wet-soil-y'));
    });
  });

  it('shows neither water nor a line when the moisture is not known', () => {
    render(<PotDrawing shape="tall" potDepthClass="medium" moisture={null} threshold={20} />);

    expect(screen.queryByTestId('pot-wet-soil')).not.toBeInTheDocument();
    expect(screen.queryByTestId('pot-alert-line')).not.toBeInTheDocument();
  });

  it('leaves out the sensor for a plant without one', () => {
    render(<PotDrawing shape="tall" potDepthClass="in_ground" moisture={null} hasSensor={false} />);

    expect(screen.queryByTestId('pot-probe')).not.toBeInTheDocument();
  });
});
