import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { Stepper } from '@mantine/core';
import { renderWithProviders, screen, within } from '@/test/render';
import SetupWizardModal from './SetupWizardModal';

function renderWizard(props: Partial<Parameters<typeof SetupWizardModal>[0]> = {}) {
  return renderWithProviders(
    <SetupWizardModal
      opened
      onClose={vi.fn()}
      title="Add a sensor"
      closeLabel="Close the wizard"
      activeStep={1}
      actions={<button type="button">Next</button>}
      {...props}
    >
      <Stepper.Step label="Prepare">Get the sensor ready</Stepper.Step>
      <Stepper.Step label="Connect">Connect it</Stepper.Step>
      <Stepper.Completed>All done</Stepper.Completed>
    </SetupWizardModal>,
  );
}

describe('SetupWizardModal', () => {
  it('shows the title, the active step and the buttons', () => {
    renderWizard();

    const dialog = screen.getByRole('dialog', { name: 'Add a sensor' });
    expect(within(dialog).getByText('Connect it')).toBeInTheDocument();
    expect(within(dialog).queryByText('Get the sensor ready')).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Next' })).toBeInTheDocument();
  });

  it('closes from the labelled close button', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWizard({ onClose });

    await user.click(screen.getByRole('button', { name: 'Close the wizard' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('goes back to a step the person clicks', async () => {
    const user = userEvent.setup();
    const onStepClick = vi.fn();
    renderWizard({ onStepClick });

    await user.click(screen.getByRole('button', { name: /Prepare/ }));

    expect(onStepClick).toHaveBeenCalledWith(0);
  });
});
