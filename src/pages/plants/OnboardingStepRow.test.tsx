import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import OnboardingStepRow, { type OnboardingChecklistStep } from './OnboardingStepRow';

const LOCATION_STEP: OnboardingChecklistStep = {
  key: 'location',
  icon: <span>pin</span>,
  label: 'Set your location',
  description: 'Used for the weather forecast.',
  href: '/plants?setLocation=1',
};

/** Shows the location step with the given state and spies for its two actions. */
function renderStepRow({ isDone = false, isSkippable = true } = {}) {
  const onSkip = vi.fn();
  const onOpen = vi.fn();
  renderWithProviders(
    <OnboardingStepRow
      step={LOCATION_STEP}
      isDone={isDone}
      isSkippable={isSkippable}
      onSkip={onSkip}
      onOpen={onOpen}
    />,
  );
  return { onSkip, onOpen };
}

describe('OnboardingStepRow', () => {
  it('shows a step to do with its description, Skip and Go', () => {
    renderStepRow();

    expect(screen.getByText('Set your location')).not.toHaveStyle({ textDecoration: 'line-through' });
    expect(screen.getByText('Used for the weather forecast.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Skip for now' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Go' })).toBeInTheDocument();
  });

  it('opens the step when the row is clicked', async () => {
    const user = userEvent.setup();
    const { onOpen } = renderStepRow();

    await user.click(screen.getByText('Set your location'));

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('opens the step once when Go is clicked', async () => {
    const user = userEvent.setup();
    const { onOpen } = renderStepRow();

    await user.click(screen.getByRole('button', { name: 'Go' }));

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('skips the step without opening it', async () => {
    const user = userEvent.setup();
    const { onSkip, onOpen } = renderStepRow();

    await user.click(screen.getByRole('button', { name: 'Skip for now' }));

    expect(onSkip).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('offers no Skip on a step that cannot be skipped', () => {
    renderStepRow({ isSkippable: false });

    expect(screen.queryByRole('button', { name: 'Skip for now' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Go' })).toBeInTheDocument();
  });

  it('strikes a done step through and does nothing when it is clicked', async () => {
    const user = userEvent.setup();
    const { onOpen } = renderStepRow({ isDone: true, isSkippable: false });

    await user.click(screen.getByText('Set your location'));

    expect(screen.getByText('Set your location')).toHaveStyle({ textDecoration: 'line-through' });
    expect(screen.queryByText('Used for the weather forecast.')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(onOpen).not.toHaveBeenCalled();
  });
});
