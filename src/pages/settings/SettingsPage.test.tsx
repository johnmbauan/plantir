import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { notifications } from '@mantine/notifications';
import { renderWithProviders, screen, waitFor } from '@/test/render';
import { buildSession } from '@/test/builders/session';
import type { NotificationPreferences } from '@/services/userSettingsService';
import SettingsPage from './SettingsPage';

const fetchSettings = vi.fn();
const markOnboardingStepComplete = vi.fn();

const { mockSetLocale, mockUseAuth } = vi.hoisted(() => ({
  mockSetLocale: vi.fn(),
  mockUseAuth: vi.fn(),
}));

vi.mock('@/services/userSettingsService', () => ({
  fetchSettings: (...args: unknown[]) => fetchSettings(...args),
}));

vi.mock('@/services/onboardingService', () => ({
  markOnboardingStepComplete: (...args: unknown[]) => markOnboardingStepComplete(...args),
}));

vi.mock('@/context/AuthContext', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/context/AuthContext')>();
  return { ...actual, useAuth: () => mockUseAuth() };
});

vi.mock('@/context/LanguageContext', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/context/LanguageContext')>();
  return { ...actual, useLanguage: () => ({ locale: 'en' as const, setLocale: mockSetLocale }) };
});

vi.mock('./ProfileSettings', () => ({ default: () => <div>You section</div> }));

vi.mock('./NotificationChoices', () => ({
  default: ({ initialPreferences, accountEmail }: { initialPreferences: NotificationPreferences; accountEmail: string }) => (
    <div data-testid="notification-choices">{JSON.stringify({ ...initialPreferences, accountEmail })}</div>
  ),
}));

vi.mock('./TelegramSettings', () => ({
  default: ({ initialChatId }: { initialChatId: string }) => <div data-testid="telegram-settings">{`chat:${initialChatId}`}</div>,
}));

vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }));

/** Reads the choices the page handed to the Notifications section. */
function readHandedPreferences() {
  return JSON.parse(screen.getByTestId('notification-choices').textContent ?? '{}');
}

describe('SettingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({ session: buildSession(), user: buildSession().user, loading: false });
    mockSetLocale.mockResolvedValue(undefined);
    markOnboardingStepComplete.mockResolvedValue({ newlyCompleted: true, dismissed: false });
    fetchSettings.mockResolvedValue({
      browser_notifications_enabled: true,
      email_notifications_enabled: false,
      expedition_notifications_enabled: null,
      telegram_chat_id: '12345',
      notification_hour: 9,
      notification_timezone: 'Europe/Rome',
    });
  });

  it('says that changes save as they are made, and shows every part', async () => {
    renderWithProviders(<SettingsPage />);

    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByText('Changes save as you make them, and apply to all your sensors.')).toBeInTheDocument();
    expect(screen.getByText('You section')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Language' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    expect(await screen.findByTestId('telegram-settings')).toHaveTextContent('chat:12345');
  });

  it('shows a placeholder until the saved notifications load', () => {
    fetchSettings.mockReturnValue(new Promise(() => {}));
    renderWithProviders(<SettingsPage />);

    expect(screen.getByTestId('settings-loading')).toBeInTheDocument();
    expect(screen.queryByTestId('notification-choices')).not.toBeInTheDocument();
  });

  it('hands the saved choices and the account email to the Notifications part', async () => {
    renderWithProviders(<SettingsPage />);

    await screen.findByTestId('notification-choices');
    expect(readHandedPreferences()).toEqual({
      notificationHour: 9,
      notificationTimezone: 'Europe/Rome',
      inAppEnabled: true,
      emailEnabled: false,
      expeditionEnabled: false,
      accountEmail: 'test@example.com',
    });
  });

  it('starts from the defaults when the account has nothing saved', async () => {
    fetchSettings.mockResolvedValue(null);
    renderWithProviders(<SettingsPage />);

    await screen.findByTestId('notification-choices');
    expect(readHandedPreferences()).toMatchObject({ notificationHour: 6, inAppEnabled: true, emailEnabled: false });
    expect(screen.getByTestId('telegram-settings')).toHaveTextContent('chat:');
  });

  it('shows an error and the defaults when the settings cannot be loaded', async () => {
    fetchSettings.mockRejectedValue(new Error('Load failed'));
    renderWithProviders(<SettingsPage />);

    await waitFor(() => {
      expect(notifications.show).toHaveBeenCalledWith(expect.objectContaining({ title: 'Error', message: 'Load failed' }));
    });
    expect(await screen.findByTestId('notification-choices')).toBeInTheDocument();
  });

  it('completes the onboarding review step when opened from the checklist', async () => {
    renderWithProviders(<SettingsPage />, { route: '/settings?review=notifications' });

    await waitFor(() => expect(markOnboardingStepComplete).toHaveBeenCalledWith('notifications'));
  });

  it('logs when the onboarding review step cannot be recorded', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    markOnboardingStepComplete.mockRejectedValue(new Error('offline'));
    renderWithProviders(<SettingsPage />, { route: '/settings?review=notifications' });

    await waitFor(() => {
      expect(errorSpy).toHaveBeenCalledWith('Failed to record onboarding notifications step:', expect.any(Error));
    });
    errorSpy.mockRestore();
  });

  it('leaves the onboarding step alone when opened any other way', async () => {
    renderWithProviders(<SettingsPage />);

    await screen.findByTestId('notification-choices');
    expect(markOnboardingStepComplete).not.toHaveBeenCalled();
  });

  it('changes the language and confirms it in the new language', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SettingsPage />);

    await user.click(screen.getByText('Italiano'));

    await waitFor(() => {
      expect(mockSetLocale).toHaveBeenCalledWith('it');
      expect(notifications.show).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Lingua aggiornata',
          message: "La lingua dell'interfaccia è stata impostata su italiano.",
        }),
      );
    });
  });

  it('shows an error when the language cannot be changed', async () => {
    mockSetLocale.mockRejectedValue(new Error('locale failed'));
    const user = userEvent.setup();
    renderWithProviders(<SettingsPage />);

    await user.click(screen.getByText('Italiano'));

    await waitFor(() => {
      expect(notifications.show).toHaveBeenCalledWith(expect.objectContaining({ title: 'Error', message: 'locale failed' }));
    });
  });
});
