import { describe, it, expect } from 'vitest';
import { renderWithProviders, screen } from '@/test/render';
import AddManualIntro from './AddManualIntro';

describe('AddManualIntro', () => {
  it('renders guidance about manual device add', () => {
    renderWithProviders(<AddManualIntro />);

    expect(screen.getByText(/Set up a sensor/i)).toBeInTheDocument();
    expect(screen.getByText(/serial number printed on your sensor/i)).toBeInTheDocument();
  });
});
