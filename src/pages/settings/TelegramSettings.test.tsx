import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { notifications } from '@mantine/notifications';
import { renderWithProviders, screen, waitFor } from '@/test/render';
import TelegramSettings from './TelegramSettings';
import type { useTelegramLinking } from './useTelegramLinking';

const saveTelegramChatId = vi.fn();
const sendTelegramTestMessage = vi.fn();
const recordClientEventAndToastUnlocks = vi.fn();
const markOnboardingStepComplete = vi.fn();
const startLinking = vi.fn();
const cancelLinking = vi.fn();
let linkingState: Partial<ReturnType<typeof useTelegramLinking>> = {};
let reportLinkedChat: (chatId: string) => void = () => {};

vi.mock('@/services/telegramService', () => ({
  saveTelegramChatId: (...args: unknown[]) => saveTelegramChatId(...args),
  sendTelegramTestMessage: (...args: unknown[]) => sendTelegramTestMessage(...args),
}));

vi.mock('@/services/achievementService', () => ({
  recordClientEventAndToastUnlocks: (...args: unknown[]) => recordClientEventAndToastUnlocks(...args),
}));

vi.mock('@/services/onboardingService', () => ({
  markOnboardingStepComplete: (...args: unknown[]) => markOnboardingStepComplete(...args),
}));

vi.mock('./useTelegramLinking', () => ({
  useTelegramLinking: ({ onLinked }: { onLinked: (chatId: string) => void }) => {
    reportLinkedChat = onLinked;
    return {
      openedLink: null,
      isCreatingLink: false,
      hasLinkFailed: false,
      hasLinkExpired: false,
      startLinking,
      cancelLinking,
      ...linkingState,
    };
  },
}));

vi.mock('./TelegramSetupAccordion', () => ({ default: () => <div>Telegram setup instructions</div> }));

vi.mock('./TelegramChatIdField', () => ({
  TelegramChatIdField: ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
    <input aria-label="Telegram Chat ID" value={value} onChange={(event) => onChange(event.currentTarget.value)} />
  ),
}));

vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }));

describe('TelegramSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    linkingState = {};
    saveTelegramChatId.mockResolvedValue(undefined);
    sendTelegramTestMessage.mockResolvedValue(undefined);
    recordClientEventAndToastUnlocks.mockResolvedValue(undefined);
    markOnboardingStepComplete.mockResolvedValue({ newlyCompleted: true, dismissed: false });
  });

  describe('before Telegram is connected', () => {
    it('offers one button that opens the bot, and explains what happens next', async () => {
      const user = userEvent.setup();
      renderWithProviders(<TelegramSettings initialChatId="" />);

      await user.click(screen.getByRole('button', { name: 'Connect Telegram' }));

      expect(startLinking).toHaveBeenCalledWith('chat');
      expect(screen.getByText(/Press Start there, then come back here/)).toBeInTheDocument();
    });

    it('can send the alerts to a family group instead', async () => {
      const user = userEvent.setup();
      renderWithProviders(<TelegramSettings initialChatId="" />);

      await user.click(screen.getByRole('button', { name: 'Send the alerts to a family group instead' }));

      expect(startLinking).toHaveBeenCalledWith('group');
    });

    it('waits for Start with a way to open Telegram again or cancel', async () => {
      const user = userEvent.setup();
      linkingState = { openedLink: { url: 'https://t.me/PlantirBot?start=abc', expiresAt: '2026-07-06T12:15:00Z' } };
      renderWithProviders(<TelegramSettings initialChatId="" />);

      expect(screen.getByText('Waiting for you to press Start in Telegram…')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Open Telegram' })).toHaveAttribute('href', 'https://t.me/PlantirBot?start=abc');
      expect(screen.queryByRole('button', { name: 'Connect Telegram' })).not.toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(cancelLinking).toHaveBeenCalled();
    });

    it('says when the link expired or could not be made', () => {
      linkingState = { hasLinkExpired: true, hasLinkFailed: true };
      renderWithProviders(<TelegramSettings initialChatId="" />);

      expect(screen.getByText('The link expired. Press Connect Telegram again.')).toBeInTheDocument();
      expect(screen.getByText("Telegram couldn't be opened. Try again in a moment.")).toBeInTheDocument();
    });

    it('shows the connected state, and records it, once Telegram links the chat', async () => {
      renderWithProviders(<TelegramSettings initialChatId="" />);

      reportLinkedChat('4242');

      expect(await screen.findByText('Connected to Telegram')).toBeInTheDocument();
      expect(notifications.show).toHaveBeenCalledWith(expect.objectContaining({ title: 'Connected to Telegram' }));
      expect(recordClientEventAndToastUnlocks).toHaveBeenCalledWith('notification_settings_saved');
      expect(markOnboardingStepComplete).toHaveBeenCalledWith('notifications');
    });

    it('still accepts a chat id typed by hand', async () => {
      const user = userEvent.setup();
      renderWithProviders(<TelegramSettings initialChatId="" />);

      await user.click(screen.getByRole('button', { name: 'Enter a chat ID instead' }));
      expect(screen.getByRole('button', { name: 'Enter a chat ID instead' })).toHaveAttribute('aria-expanded', 'true');
      expect(await screen.findByRole('button', { name: 'Use this chat' })).toBeDisabled();

      await user.type(screen.getByLabelText('Telegram Chat ID'), ' -100123 ');
      await user.click(screen.getByRole('button', { name: 'Use this chat' }));

      await waitFor(() => expect(saveTelegramChatId).toHaveBeenCalledWith('-100123'));
      expect(await screen.findByText('Connected to Telegram')).toBeInTheDocument();
    });

    it('keeps the typed chat id when saving it fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      saveTelegramChatId.mockRejectedValue(new Error('offline'));
      const user = userEvent.setup();
      renderWithProviders(<TelegramSettings initialChatId="" />);

      await user.click(screen.getByRole('button', { name: 'Enter a chat ID instead' }));
      await user.type(screen.getByLabelText('Telegram Chat ID'), '42');
      await user.click(screen.getByRole('button', { name: 'Use this chat' }));

      await waitFor(() => expect(notifications.show).toHaveBeenCalled());
      expect(screen.getByLabelText('Telegram Chat ID')).toHaveValue('42');
      vi.restoreAllMocks();
    });
  });

  describe('once Telegram is connected', () => {
    it('sends a test message and says it went', async () => {
      const user = userEvent.setup();
      renderWithProviders(<TelegramSettings initialChatId="4242" />);

      expect(screen.getByText('Connected to Telegram')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Send a test message' }));

      expect(sendTelegramTestMessage).toHaveBeenCalled();
      expect(await screen.findByText('Sent. Check Telegram.')).toBeInTheDocument();
    });

    it('says when the test message did not arrive', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      sendTelegramTestMessage.mockRejectedValue(new Error('blocked'));
      const user = userEvent.setup();
      renderWithProviders(<TelegramSettings initialChatId="4242" />);

      await user.click(screen.getByRole('button', { name: 'Send a test message' }));

      expect(await screen.findByText(/The test message didn't arrive/)).toBeInTheDocument();
      vi.restoreAllMocks();
    });

    it('disconnects and offers to connect again', async () => {
      const user = userEvent.setup();
      renderWithProviders(<TelegramSettings initialChatId="4242" />);

      await user.click(screen.getByRole('button', { name: 'Disconnect' }));

      expect(saveTelegramChatId).toHaveBeenCalledWith('');
      expect(await screen.findByRole('button', { name: 'Connect Telegram' })).toBeInTheDocument();
    });

    it('stays connected when disconnecting fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      saveTelegramChatId.mockRejectedValue(new Error('offline'));
      const user = userEvent.setup();
      renderWithProviders(<TelegramSettings initialChatId="4242" />);

      await user.click(screen.getByRole('button', { name: 'Disconnect' }));

      await waitFor(() => expect(notifications.show).toHaveBeenCalled());
      expect(screen.getByText('Connected to Telegram')).toBeInTheDocument();
      vi.restoreAllMocks();
    });
  });
});
