import { describe, it, expect, beforeEach, vi } from 'vitest';
import { FunctionsHttpError } from '@supabase/supabase-js';

const mockRecordClientEventAndToastUnlocks = vi.fn();

vi.mock('@/services/achievementService', () => ({
  recordClientEventAndToastUnlocks: (...args: unknown[]) => mockRecordClientEventAndToastUnlocks(...args),
}));

import '@/test/mocks/supabase';
import { resetSupabaseMocks, mockAuthenticatedUser, setupFromMocks, mockInvoke, mockFrom } from '@/test/mocks/supabase';
import {
  createTelegramLink,
  lookupTelegramChat,
  saveTelegramChatId,
  sendTelegramTestMessage,
} from './telegramService';

describe('telegramService', () => {
  beforeEach(() => {
    resetSupabaseMocks();
    vi.clearAllMocks();
    mockRecordClientEventAndToastUnlocks.mockResolvedValue(undefined);
  });

  describe('saveTelegramChatId', () => {
    it('saves the chat and records the achievement event', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notification_settings: { data: null, error: null } });

      await saveTelegramChatId('-100123');

      const chain = mockFrom.mock.results[0]?.value as { upsert: ReturnType<typeof vi.fn> };
      expect(chain.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ telegram_chat_id: '-100123' }),
        { onConflict: 'user_id' },
      );
      expect(mockRecordClientEventAndToastUnlocks).toHaveBeenCalledWith('notification_settings_saved');
    });

    it('clears the chat to disconnect, without an achievement event', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notification_settings: { data: null, error: null } });

      await saveTelegramChatId('');

      expect(mockRecordClientEventAndToastUnlocks).not.toHaveBeenCalled();
    });

    it('throws when the database refuses', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ notification_settings: { data: null, error: new Error('DB error') } });

      await expect(saveTelegramChatId('42')).rejects.toThrow('DB error');
    });
  });

  describe('createTelegramLink', () => {
    it('returns the links the server made', async () => {
      const link = { chatUrl: 'https://t.me/Bot?start=abc', groupUrl: 'https://t.me/Bot?startgroup=abc', expiresAt: '2026-07-06T12:15:00Z' };
      mockInvoke.mockResolvedValue({ data: link, error: null });

      await expect(createTelegramLink()).resolves.toEqual(link);
      expect(mockInvoke).toHaveBeenCalledWith('telegram-connect', { body: { action: 'createLink' } });
    });

    it('throws when the server fails', async () => {
      mockInvoke.mockResolvedValue({ data: null, error: new Error('Edge function error') });

      await expect(createTelegramLink()).rejects.toThrow('Edge function error');
    });
  });

  describe('sendTelegramTestMessage', () => {
    it('asks the server to send the test message', async () => {
      mockInvoke.mockResolvedValue({ data: { sent: true }, error: null });

      await sendTelegramTestMessage();

      expect(mockInvoke).toHaveBeenCalledWith('telegram-connect', { body: { action: 'sendTest' } });
    });

    it('throws when the message could not be sent', async () => {
      mockInvoke.mockResolvedValue({ data: null, error: new Error('Edge function error') });

      await expect(sendTelegramTestMessage()).rejects.toThrow('Edge function error');
    });

    it('throws when the answer says the message was not sent', async () => {
      mockInvoke.mockResolvedValue({ data: { error: 'telegram_not_linked' }, error: null });

      await expect(sendTelegramTestMessage()).rejects.toThrow('telegram_not_linked');
    });
  });

  describe('lookupTelegramChat', () => {
    it('returns chat metadata from the edge function', async () => {
      mockInvoke.mockResolvedValue({
        data: { type: 'private', firstName: 'John', lastName: 'Doe', username: 'johndoe' },
        error: null,
      });

      await expect(lookupTelegramChat('123456789')).resolves.toEqual({
        type: 'private',
        firstName: 'John',
        lastName: 'Doe',
        username: 'johndoe',
      });
      expect(mockInvoke).toHaveBeenCalledWith('telegram-chat-lookup', {
        body: { chatId: '123456789' },
      });
    });

    it.each(['invalid_chat_id', 'chat_not_found', 'bot_not_in_chat', 'telegram_error'])(
      'throws the %s code the function answered with',
      async (code) => {
        mockInvoke.mockResolvedValue({
          data: null,
          error: new FunctionsHttpError(new Response(JSON.stringify({ error: code }), { status: 400 })),
        });

        await expect(lookupTelegramChat('999')).rejects.toMatchObject({ message: code, code });
      },
    );

    it('throws unknown when the call fails without a known code', async () => {
      mockInvoke.mockResolvedValue({
        data: null,
        error: new Error('Network error'),
      });

      await expect(lookupTelegramChat('123')).rejects.toMatchObject({
        message: 'unknown',
        code: 'unknown',
      });
    });

    it('throws the code when the answer holds an error', async () => {
      mockInvoke.mockResolvedValue({
        data: { error: 'bot_not_in_chat' },
        error: null,
      });

      await expect(lookupTelegramChat('-1001')).rejects.toMatchObject({
        message: 'bot_not_in_chat',
        code: 'bot_not_in_chat',
      });
    });
  });
});
