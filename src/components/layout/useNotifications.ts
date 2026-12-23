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

const POLL_INTERVAL_MS = 30 * 60 * 1000;

export function useNotifications() {
  const { session } = useAuth();
  const userId = session?.user?.id ?? null;
  const accessToken = session?.access_token ?? null;

  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [realtimeAvailable, setRealtimeAvailable] = useState(true);

  const refresh = useCallback(async () => {
    if (!userId) return;

    try {
      const unread = await fetchUnreadNotifications();
      setItems(unread);
      setLoading(false);
      void resolveSettledNotifications(unread)
        .then((resolved) => setItems(resolved))
        .catch((err) => console.error("Failed to auto-resolve notifications:", err));
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
      setLoading(false);
    }
  }, [userId]);

  const handleIncoming = useCallback((notification: AppNotification) => {
    setItems((current) => {
      if (current.some((item) => item.id === notification.id)) return current;
      return [notification, ...current];
    });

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
  }, []);

  useEffect(() => {
    if (!userId) {
      setItems([]);
      setLoading(false);
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        const unread = await fetchUnreadNotifications();
        if (cancelled) return;
        setItems(unread);
        setLoading(false);
        void resolveSettledNotifications(unread)
          .then((resolved) => {
            if (!cancelled) setItems(resolved);
          })
          .catch((err) => console.error("Failed to auto-resolve notifications:", err));
      } catch (err) {
        console.error("Failed to fetch notifications:", err);
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId]);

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

  useEffect(() => {
    if (!userId || realtimeAvailable) return;

    const pollTimer = window.setInterval(() => {
      void refresh();
    }, POLL_INTERVAL_MS);

    return () => window.clearInterval(pollTimer);
  }, [userId, realtimeAvailable, refresh]);

  const removeItem = useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    setItems([]);
  }, []);

  const signedIn = Boolean(userId);

  return {
    items: signedIn ? items : [],
    loading: signedIn ? loading : false,
    unreadCount: signedIn ? items.length : 0,
    realtimeAvailable,
    refresh,
    removeItem,
    clearAll,
  };
}
