// Holds the events the web app may report to the garden-achievements function. The web app and
// the Edge Functions both import this file.

/** Lists the events the app may report through `record_client_event`; any other key is refused. */
export const ALLOWED_CLIENT_EVENTS = [
  "weather_city_set",
  "viewed_30d_history",
  "alert_hour_visit",
  "inbox_cleared",
  "notification_settings_saved",
] as const;

/** Names an event the app may report. */
export type ClientEventKey = (typeof ALLOWED_CLIENT_EVENTS)[number];

/** Tells whether a key sent by the app is an event it may report. */
export function isClientEventKey(key: string): key is ClientEventKey {
  return (ALLOWED_CLIENT_EVENTS as readonly string[]).includes(key);
}
