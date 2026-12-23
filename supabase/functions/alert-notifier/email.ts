import type { PoolClient } from "postgres";
import type { OfflineDigestItem, WateringDigestItem } from "./types.ts";
import { getAccountLocale } from "../_shared/locale.ts";
import { buildDigestEmail } from "./emailTemplate.ts";
import { sendResendEmail } from "../_shared/resend.ts";

/** Holds how many digest emails the run sent and how many it skipped. */
export interface EmailDigestResult {
  sent: number;
  skipped: number;
}

/** Holds one account's digest: where it goes and the plants it lists. */
interface DigestUser {
  userId: string;
  email: string;
  locale: string;
  timezone: string;
  watering: WateringDigestItem[];
  offline: OfflineDigestItem[];
}

/** Groups the watering and offline items into one digest per account. */
function groupDigestItemsByUser(
  wateringItems: WateringDigestItem[],
  offlineItems: OfflineDigestItem[],
): DigestUser[] {
  const byUser = new Map<string, DigestUser>();

  function findOrAddUser(item: { userId: string; email: string; locale: string; notificationTimezone: string }) {
    let user = byUser.get(item.userId);
    if (!user) {
      user = {
        userId: item.userId,
        email: item.email,
        locale: item.locale,
        timezone: item.notificationTimezone,
        watering: [],
        offline: [],
      };
      byUser.set(item.userId, user);
    }
    return user;
  }

  for (const item of wateringItems) {
    findOrAddUser(item).watering.push(item);
  }
  for (const item of offlineItems) {
    findOrAddUser(item).offline.push(item);
  }

  return [...byUser.values()];
}

/**
 * Claims today's email slot for an account, in its time zone, and tells whether it got it. An
 * account gets at most one digest a day, even when two runs overlap.
 */
async function claimSendSlot(
  connection: PoolClient,
  userId: string,
  timezone: string,
): Promise<boolean> {
  const { rows } = await connection.queryObject<{ userId: string }>(
    `INSERT INTO notification_email_log (user_id, local_date)
     VALUES ($1::uuid, (NOW() AT TIME ZONE $2)::date)
     ON CONFLICT (user_id, local_date) DO NOTHING
     RETURNING user_id AS "userId"`,
    [userId, timezone],
  );
  return rows.length > 0;
}

/** Gives back today's email slot after a failed send, so a later run can try again. */
async function releaseSendSlot(
  connection: PoolClient,
  userId: string,
  timezone: string,
): Promise<void> {
  await connection.queryObject(
    `DELETE FROM notification_email_log
     WHERE user_id = $1::uuid
       AND local_date = (NOW() AT TIME ZONE $2)::date`,
    [userId, timezone],
  );
}

export async function sendEmailDigests(
  connection: PoolClient,
  wateringItems: WateringDigestItem[],
  offlineItems: OfflineDigestItem[],
  resendApiKey: string | undefined,
  from: string | undefined,
  appOrigin: string,
): Promise<EmailDigestResult> {
  if (!resendApiKey || !from) {
    if (wateringItems.length > 0 || offlineItems.length > 0) {
      console.warn("Skipping email digests: RESEND_API_KEY or RESEND_FROM is not set");
    }
    return { sent: 0, skipped: 0 };
  }

  const users = groupDigestItemsByUser(wateringItems, offlineItems);
  let sent = 0;
  let skipped = 0;

  for (const user of users) {
    if (!user.email || (user.watering.length === 0 && user.offline.length === 0)) {
      skipped += 1;
      continue;
    }

    const claimed = await claimSendSlot(connection, user.userId, user.timezone);
    if (!claimed) {
      skipped += 1;
      continue;
    }

    const locale = getAccountLocale(user.locale);
    const { subject, html, text } = buildDigestEmail({
      locale,
      timezone: user.timezone,
      appOrigin,
      watering: user.watering,
      offline: user.offline,
    });

    try {
      await sendResendEmail(resendApiKey, {
        from,
        to: user.email,
        subject,
        html,
        text,
      });
      sent += 1;
    } catch (error) {
      console.error("Failed to send digest email:", error);
      await releaseSendSlot(connection, user.userId, user.timezone);
      skipped += 1;
    }
  }

  return { sent, skipped };
}
