import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor } from '@/test/render';
import NotificationChoices from './NotificationChoices';

const saveNotificationPreferences = vi.fn();
const markOnboardingStepComplete = vi.fn();

vi.mock('@/services/userSettingsService', () => ({
  saveNotificationPreferences: (...args: unknown[]) => saveNotificationPreferences(...args),
}));

vi.mock('@/services/onboardingService', () => ({
  markOnboardingStepComplete: (...args: unknown[]) => markOnboardingStepComplete(...args),
}));

const savedPreferences = {
  notificationHour: 9,
  notificationTimezone: 'Europe/Rome',
  inAppEnabled: true,
  emailEnabled: false,
  expeditionEnabled: false,
};

function renderChoices(accountEmail = 'test@example.com') {
  return renderWithProviders(<NotificationChoices initialPreferences={savedPreferences} accountEmail={accountEmail} />);
}

describe('NotificationChoices', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    saveNotificationPreferences.mockResolvedValue(undefined);
    markOnboardingStepComplete.mockResolvedValue({ newlyCompleted: true, dismissed: false });
  });

  it('shows the saved choices', () => {
    renderChoices();

    expect(screen.getByRole('switch', { name: /^In the app/ })).toBeChecked();
    expect(screen.getByRole('switch', { name: /^By email/ })).not.toBeChecked();
    expect(screen.getByRole('switch', { name: /^Expedition returns by email or Telegram/ })).not.toBeChecked();
    expect(screen.getByRole('textbox', { name: 'Send the daily alerts at' })).toHaveValue('09:00');
    expect(screen.getByRole('textbox', { name: 'Time zone' })).toHaveValue('Europe/Rome');
    expect(screen.getByText('One summary a day to test@example.com.')).toBeInTheDocument();
  });

  it('describes the email summary without an address when the account has none', () => {
    renderChoices('');

    expect(screen.getByText('One summary a day to your account email.')).toBeInTheDocument();
  });

  it('saves email summaries as soon as the switch is turned on, and says so', async () => {
    const user = userEvent.setup();
    renderChoices();

    await user.click(screen.getByRole('switch', { name: /^By email/ }));

    await waitFor(() => {
      expect(saveNotificationPreferences).toHaveBeenCalledWith({ ...savedPreferences, emailEnabled: true });
    });
    expect(markOnboardingStepComplete).toHaveBeenCalledWith('notifications');
    expect(await screen.findByText('Saved')).toBeInTheDocument();
  });

  it('saves in-app notices and expedition returns as they change', async () => {
    const user = userEvent.setup();
    renderChoices();

    await user.click(screen.getByRole('switch', { name: /^In the app/ }));
    await user.click(screen.getByRole('switch', { name: /^Expedition returns by email or Telegram/ }));

    await waitFor(() => {
      expect(saveNotificationPreferences).toHaveBeenLastCalledWith({
        ...savedPreferences,
        inAppEnabled: false,
        expeditionEnabled: true,
      });
    });
  });

  it('saves the hour and the time zone as soon as they are picked', async () => {
    const user = userEvent.setup();
    renderChoices();

    await user.click(screen.getByRole('textbox', { name: 'Send the daily alerts at' }));
    await user.click(await screen.findByText('10:00'));
    await user.click(screen.getByRole('textbox', { name: 'Time zone' }));
    await user.click(await screen.findByText('Europe/London'));

    await waitFor(() => {
      expect(saveNotificationPreferences).toHaveBeenLastCalledWith({
        ...savedPreferences,
        notificationHour: 10,
        notificationTimezone: 'Europe/London',
      });
    });
  });

  it('says when a choice could not be saved', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    saveNotificationPreferences.mockRejectedValue(new Error('Save failed'));
    const user = userEvent.setup();
    renderChoices();

    await user.click(screen.getByRole('switch', { name: /^By email/ }));

    expect(await screen.findByText("Couldn't save. Try again.")).toBeInTheDocument();
    expect(markOnboardingStepComplete).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('logs when recording the onboarding step fails after a successful save', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    markOnboardingStepComplete.mockRejectedValue(new Error('onboarding failed'));
    const user = userEvent.setup();
    renderChoices();

    await user.click(screen.getByRole('switch', { name: /^By email/ }));

    await waitFor(() => {
      expect(errorSpy).toHaveBeenCalledWith('Failed to record onboarding notifications step:', expect.any(Error));
    });
    expect(await screen.findByText('Saved')).toBeInTheDocument();
    errorSpy.mockRestore();
  });
});
