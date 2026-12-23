import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ActionIcon, Box, Button, Group, Indicator, Menu, ScrollArea, Text } from "@mantine/core";
import { IconBell } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useNotifications } from "./useNotifications";
import {
  isWateringPayload,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from "@/services/notificationService";
import { snoozeNotification } from "@/services/plantSnoozeService";
import { getNotificationHref } from "@/utils/notificationDisplay";
import { showErrorToast, showSuccessToast } from "@/utils/toasts";
import NotificationItem, { type SnoozeHours } from "./NotificationItem";
import "./NotificationBell.css";

/** Shows the bell with the unread count, and a menu that lists, opens, snoozes and clears notifications. */
export default function NotificationBell() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { items, unreadCount, removeItem, clearAll, refresh, realtimeAvailable } =
    useNotifications();
  const [markingAll, setMarkingAll] = useState(false);
  const [snoozingId, setSnoozingId] = useState<string | null>(null);

  async function handleSelect(notification: AppNotification) {
    try {
      await markNotificationRead(notification.id);
      removeItem(notification.id);
      navigate(getNotificationHref(notification));
    } catch (err) {
      showErrorToast(err);
    }
  }

  async function handleSnooze(notification: AppNotification, hours: SnoozeHours) {
    if (!isWateringPayload(notification.payload)) return;
    setSnoozingId(notification.id);
    try {
      await snoozeNotification(notification.payload.plantId, hours);
      await markNotificationRead(notification.id);
      removeItem(notification.id);
      showSuccessToast(t("notifications.snoozed.title"), t("notifications.snoozed.message", { plantName: notification.payload.plantName, hours }));
    } catch (err) {
      showErrorToast(err);
    } finally {
      setSnoozingId(null);
    }
  }

  async function handleMarkAllRead() {
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      clearAll();
    } catch (err) {
      showErrorToast(err);
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <Menu
      position="bottom-end"
      width="min(360px, calc(100vw - 16px))"
      shadow="md"
      onOpen={() => {
        // Realtime keeps the inbox fresh; only re-fetch when that channel is down.
        if (!realtimeAvailable) void refresh();
      }}
    >
      <Indicator
        inline
        label={unreadCount > 9 ? "9+" : unreadCount}
        size={20}
        offset={10}
        disabled={unreadCount === 0}
        color="var(--terracotta-600)"
        classNames={{ indicator: "notification-count" }}
      >
        <Menu.Target>
          <ActionIcon
            variant="subtle"
            color="gray"
            size={44}
            aria-label={t("notifications.bellAria")}
            style={{ color: "var(--ink)" }}
          >
            <IconBell size={20} />
          </ActionIcon>
        </Menu.Target>
      </Indicator>

      <Menu.Dropdown>
        <Group justify="space-between" px="sm" py="xs">
          <Text fw={600} size="sm">
            {t("notifications.title")}
          </Text>
          {items.length > 0 && (
            <Button
              variant="subtle"
              size="compact-sm"
              loading={markingAll}
              onClick={() => void handleMarkAllRead()}
            >
              {t("notifications.markAllAsRead")}
            </Button>
          )}
        </Group>

        {items.length === 0 ? (
          <Box px="sm" py="md">
            <Text size="sm" c="dimmed" ta="center">
              {t("notifications.empty")}
            </Text>
          </Box>
        ) : (
          <ScrollArea.Autosize mah={360} type="auto">
            {items.map((notification) => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                onSelect={(item) => void handleSelect(item)}
                onSnooze={(item, hours) => void handleSnooze(item, hours)}
                isSnoozing={snoozingId === notification.id}
              />
            ))}
          </ScrollArea.Autosize>
        )}
      </Menu.Dropdown>
    </Menu>
  );
}
