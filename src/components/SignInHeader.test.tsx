import { describe, it, expect } from 'vitest';
import { renderWithProviders, screen } from '@/test/render';
import SignInHeader from './SignInHeader';

describe('SignInHeader', () => {
  it('shows the logo and the language switch', () => {
    renderWithProviders(<SignInHeader />);

    expect(screen.getByText('Plantir')).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Language' })).toBeInTheDocument();
  });
});
