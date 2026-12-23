import { describe, it, expect } from 'vitest';
import { renderWithProviders, screen } from '@/test/render';
import SetupWizardDoneStep from './SetupWizardDoneStep';

describe('SetupWizardDoneStep', () => {
  it('shows the title and the words under it', () => {
    renderWithProviders(
      <SetupWizardDoneStep title="Sensor added">
        <p>It will send its first reading soon.</p>
      </SetupWizardDoneStep>,
    );

    expect(screen.getByText('Sensor added')).toBeInTheDocument();
    expect(screen.getByText('It will send its first reading soon.')).toBeInTheDocument();
  });
});
