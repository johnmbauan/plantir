import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import IconBattery from './IconBattery';

function getFill(container: HTMLElement) {
  return container.querySelectorAll('rect')[1] ?? null;
}

describe('IconBattery', () => {
  it('draws a little charge when it is a plain symbol', () => {
    const { container } = render(<IconBattery />);

    expect(getFill(container)).toHaveAttribute('width', '2.5');
  });

  it('fills the battery to the charge it is given', () => {
    const { container } = render(<IconBattery percent={50} />);

    expect(getFill(container)).toHaveAttribute('width', '4.5');
  });

  it('draws no fill for an empty battery, and a full one above 100 %', () => {
    expect(getFill(render(<IconBattery percent={0} />).container)).toBeNull();
    expect(getFill(render(<IconBattery percent={140} />).container)).toHaveAttribute('width', '9');
  });
});
