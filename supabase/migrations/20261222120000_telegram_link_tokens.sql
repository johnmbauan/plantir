-- One-time codes that link a Telegram chat to a Plantir account.
-- The Settings page asks the telegram-connect function for a code and opens the bot with it.
-- When the person presses Start, Telegram sends "/start <code>" to the telegram-webhook function,
-- which stores that chat's id in notification_settings and marks the code used.
-- Only those two functions read or write this table, with the service role, so it has no policies.

CREATE TABLE IF NOT EXISTS public.telegram_link_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS telegram_link_tokens_user_id_idx
  ON public.telegram_link_tokens (user_id);

ALTER TABLE public.telegram_link_tokens ENABLE ROW LEVEL SECURITY;

-- Lets Settings save the other notification choices without sending the chat id, so saving
-- never overwrites a chat that the webhook linked while the page was open.
ALTER TABLE public.notification_settings
  ALTER COLUMN telegram_chat_id SET DEFAULT '';
