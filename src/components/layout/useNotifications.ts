import { useCallback, useEffect, useState } from "react";
import { notifications } from "@mantine/notifications";
import { useAuth } from "@/context/AuthContext";
import {
  resolveSettledNotifications,
  fetchUnreadNotifications,
  NOTIFICATIONS_CHANGED_EVENT,
  subscribeToNotifications,
  type AppNotification,
} from "@/services/notificationService";
import { WATERING_COLOR } from "@/constants/plantStatus";
import {
  formatNotificationCopy,
  formatNotificationSummary,
  isGardenNotificationType,
  isSanctuaryNotificationType,
} from "@/utils/notificationDisplay";
import { usePolling } from "@/hooks/usePolling";

/** How often the bell reads the inbox again when live updates are not available. */
const POLL_INTERVAL_MS = 30 * 60 * 1000;

/** Holds the unread notifications shown in the bell, and whose they are. */
interface Inbox {
  userId: string;
  items: AppNotification[];
}

/** Stays the same between renders while nothing is loaded. */
const NO_NOTIFICATIONS: AppNotification[] = [];

/**
 * Reads the unread notifications and passes them to `onItems`, then passes them again without the
 * ones that no longer apply. A failed read is logged and calls `onFailure`.
 */
async function readUnreadNotifications(
  onItems: (items: AppNotification[]) => void,
  onFailure: () => void,
): Promise<void> {
  try {
    const unread = await fetchUnreadNotifications();
    onItems(unread);
    void resolveSettledNotifications(unread)
      .then(onItems)
      .catch((err) => console.error("Failed to auto-resolve notifications:", err));
  } catch (err) {
    console.error("Failed to fetch notifications:", err);
    onFailure();
  }
}

/**
 * Keeps the unread notifications of the signed-in person for the bell.
 * - It reads them on sign-in and when the inbox changes on this device.
 * - It adds the ones that arrive live, and toasts them while the page has focus.
 * - Without live updates it reads them again every 30 minutes.
 */
export function useNotifications() {
  const { session } = useAuth();
  const userId = session?.user?.id ?? null;
  const accessToken = session?.access_token ?? null;

  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [realtimeAvailable, setRealtimeAvailable] = useState(true);

  /** Shows the unread notifications of a person, unless `isStillWanted` says no by the time they arrive. */
  const showInboxOf = useCallback(
    (forUserId: string, isStillWanted: () => boolean) =>
      readUnreadNotifications(
        (items) => {
          if (isStillWanted()) setInbox({ userId: forUserId, items });
        },
        () => {
          if (!isStillWanted()) return;
          setInbox((current) => (current?.userId === forUserId ? current : { userId: forUserId, items: [] }));
        },
      ),
    [],
  );

  const refresh = useCallback(async () => {
    if (userId) await showInboxOf(userId, () => true);
  }, [userId, showInboxOf]);

  const updateItems = useCallback((update: (items: AppNotification[]) => AppNotification[]) => {
    setInbox((current) => (current ? { ...current, items: update(current.items) } : current));
  }, []);

  const handleIncoming = useCallback((notification: AppNotification) => {
    updateItems((items) => (items.some((item) => item.id === notification.id) ? items : [notification, ...items]));

    if (isSanctuaryNotificationType(notification.type)) {
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
    }

    // Achievement and onboarding already toast from the action that created them.
    if (document.hasFocus() && notification.type !== "achievement" && notification.type !== "onboardingCompleted") {
      const { title } = formatNotificationCopy(notification);
      const isGardenNews = isGardenNotificationType(notification.type);
      notifications.show({
        title,
        message: formatNotificationSummary(notification),
        color: notification.type === "watering" ? WATERING_COLOR : isGardenNews ? "green" : "red",
        autoClose: 8000,
      });
    }
  }, [updateItems]);

  useEffect(() => {
    if (!userId) return;
    let isCurrent = true;
    void showInboxOf(userId, () => isCurrent);
    return () => {
      isCurrent = false;
    };
  }, [userId, showInboxOf]);

  useEffect(() => {
    if (!userId) return;

    const onChanged = () => {
      void refresh();
    };
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, onChanged);
    return () => {
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, onChanged);
    };
  }, [userId, refresh]);

  useEffect(() => {
    if (!userId || !accessToken) return;

    return subscribeToNotifications(userId, accessToken, handleIncoming, (status) =>
      setRealtimeAvailable(status === "connected"),
    );
  }, [userId, accessToken, handleIncoming]);

  usePolling({
    isEnabled: Boolean(userId) && !realtimeAvailable,
    intervalMs: POLL_INTERVAL_MS,
    poll: async () => {
      await refresh();
      return "continue";
    },
  });

  const removeItem = useCallback((id: string) => {
    updateItems((items) => items.filter((item) => item.id !== id));
  }, [updateItems]);

  const clearAll = useCallback(() => {
    updateItems(() => []);
  }, [updateItems]);

  const signedIn = Boolean(userId);
  const items = inbox !== null && inbox.userId === userId ? inbox.items : NO_NOTIFICATIONS;

  return {
    items,
    loading: signedIn && inbox?.userId !== userId,
    unreadCount: items.length,
    realtimeAvailable,
    refresh,
    removeItem,
    clearAll,
  };
}
