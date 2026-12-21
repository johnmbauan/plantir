import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FOLIAGE_SHAPES } from '@/constants/foliage';
import PotFoliage from './PotFoliage';

describe('PotFoliage', () => {
  it.each(FOLIAGE_SHAPES)('draws a plant for %s', (shape) => {
    render(<svg><PotFoliage shape={shape} /></svg>);

    expect(screen.getByTestId(`foliage-${shape}`)).not.toBeEmptyDOMElement();
  });
});
