// Adds watering and offline alerts to the app inbox and tells the open app about them.

import type { PoolClient } from "postgres";
import type { InsertedNotification } from "./types.ts";
import { stringifyJsonWithBigInts } from "../_shared/json.ts";
import { broadcastToUser } from "../_shared/realtimeBroadcast.ts";

/** Finds the alert of the same kind that the account has not read or resolved yet, if any. */
async function findExistingNotification(
  connection: PoolClient,
  userId: string,
  type: "watering" | "offline",
  plantId?: number,
): Promise<InsertedNotification | null> {
  if (type === "watering" && plantId != null) {
    const { rows } = await connection.queryObject<InsertedNotification>(
      `SELECT id, created_at FROM notifications
       WHERE user_id = $1 AND type = 'watering'
         AND read_at IS NULL AND resolved_at IS NULL
         AND (payload->>'plantId')::bigint = $2
       LIMIT 1`,
      [userId, plantId],
    );
    return rows[0] ?? null;
  }

  if (type === "offline") {
    const { rows } = await connection.queryObject<InsertedNotification>(
      `SELECT id, created_at FROM notifications
       WHERE user_id = $1 AND type = 'offline'
         AND read_at IS NULL AND resolved_at IS NULL
       LIMIT 1`,
      [userId],
    );
    return rows[0] ?? null;
  }

  return null;
}

/**
 * Upserts a notification row (updating if an unread/unresolved one already exists)
 * and broadcasts it over Supabase Realtime.
 * Returns the notification id, or null on failure.
 */
export async function upsertInAppNotification(
  connection: PoolClient,
  userId: string,
  type: "watering" | "offline",
  title: string,
  body: string,
  payload: Record<string, unknown>,
): Promise<string | null> {
  const plantId = type === "watering" ? Number(payload.plantId) : undefined;
  const existing = await findExistingNotification(connection, userId, type, plantId);

  let row: InsertedNotification | undefined;

  if (existing) {
    const { rows } = await connection.queryObject<InsertedNotification>(
      `UPDATE notifications
       SET title = $1, body = $2, payload = $3::jsonb, created_at = now()
       WHERE id = $4
       RETURNING id, created_at`,
      [title, body, stringifyJsonWithBigInts(payload), existing.id],
    );
    row = rows[0];
  } else {
    const { rows } = await connection.queryObject<InsertedNotification>(
      `INSERT INTO notifications (user_id, type, title, body, payload)
       VALUES ($1, $2, $3, $4, $5::jsonb)
       RETURNING id, created_at`,
      [userId, type, title, body, stringifyJsonWithBigInts(payload)],
    );
    row = rows[0];
  }

  if (!row) return null;

  await broadcastToUser(userId, "notification_created", {
    id: row.id,
    type,
    title,
    body,
    payload,
    created_at: row.created_at,
  });

  return row.id;
}
