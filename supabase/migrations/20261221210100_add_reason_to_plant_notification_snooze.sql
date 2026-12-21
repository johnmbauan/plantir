-- Records why and when a plant's watering reminder was paused, so that "I watered it" can reuse the snooze.
-- alert-notifier only looks at snoozed_until, so it already respects both reasons.
--
-- reason:
-- - later: the person asked to be reminded later.
-- - watered: the person says that they watered the plant. The next reading confirms it or not.

ALTER TABLE public.plant_notification_snooze
  ADD COLUMN IF NOT EXISTS reason text NOT NULL DEFAULT 'later',
  ADD COLUMN IF NOT EXISTS snoozed_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.plant_notification_snooze
  DROP CONSTRAINT IF EXISTS plant_notification_snooze_reason_check;

ALTER TABLE public.plant_notification_snooze
  ADD CONSTRAINT plant_notification_snooze_reason_check CHECK (reason IN ('later', 'watered'));
