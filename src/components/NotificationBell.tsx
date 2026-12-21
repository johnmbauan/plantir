import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ActionIcon,
  Avatar,
  Box,
  Button,
  Group,
  Indicator,
  Menu,
  ScrollArea,
  Stack,
  Text,
} from "@mantine/core";
import { IconBell } from "@tabler/icons-react";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { useNotifications } from "@/hooks/useNotifications";
import {
  getNotificationHref,
  isWateringPayload,
  markAllNotificationsRead,
  markNotificationRead,
  snoozeNotification,
  type AppNotification,
} from "@/services/notificationService";
import { getErrorMessage } from "@/utils/error";
import { isStorageImageUrl, PLANT_IMAGES_BUCKET, toThumbnailUrl } from "@/utils/imageVariants";
import { relativeTime } from "@/utils/time";
import { formatNotificationCopy, formatNotificationSummary } from "@/utils/notificationDisplay";
import { WATERING_COLOR } from "@/constants/plantStatus";
import "@/components/NotificationBell.css";

function notificationAvatar(notification: AppNotification): { color: string; label: string } {
  if (notification.type === "watering") return { color: WATERING_COLOR, label: "💧" };
  if (notification.type === "offline") return { color: "red", label: "📡" };
  if (notification.type === "onboardingCompleted") return { color: "green", label: "🎉" };
  return { color: "green", label: "🌿" };
}

function notificationImageUrl(raw: string | null): string | null {
  if (!raw) return null;
  if (isStorageImageUrl(raw, PLANT_IMAGES_BUCKET)) return toThumbnailUrl(raw) ?? raw;
  return raw;
}

function NotificationItem({
  notification,
  onSelect,
  onSnooze,
  snoozing,
}: {
  notification: AppNotification;
  onSelect: (notification: AppNotification) => void;
  onSnooze: (notification: AppNotification, hours: 24 | 48) => void;
  snoozing: boolean;
}) {
  const { t } = useTranslation();
  const watering = isWateringPayload(notification.payload) ? notification.payload : null;
  const { title } = formatNotificationCopy(notification);
  const imageUrl = notificationImageUrl(watering?.imageUrl ?? null);
  const fallback = notificationAvatar(notification);

  return (
    <div className="notification-item">
      <Menu.Item onClick={() => onSelect(notification)} className="notification-item__main">
        <Group align="flex-start" wrap="nowrap" gap="sm">
          {imageUrl ? (
            <Avatar src={imageUrl} radius="sm" size={36} alt="" />
          ) : (
            <Avatar radius="sm" size={36} color={fallback.color}>
              {fallback.label}
            </Avatar>
          )}
          <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
            <Text size="sm" fw={600} lineClamp={1}>
              {title}
            </Text>
            <Text size="xs" c="dimmed" lineClamp={3}>
              {formatNotificationSummary(notification)}
            </Text>
            {watering?.rain_forecasted && (
              <Text size="xs" c="var(--water-800)">
                {t("notifications.rainExpected")}
              </Text>
            )}
            <Text size="xs" c="dimmed">
              {relativeTime(notification.created_at, t) ?? ""}
            </Text>
          </Stack>
        </Group>
      </Menu.Item>
      {watering && (
        <Group gap={4} className="notification-item__snooze">
          <Menu.Item
            closeMenuOnClick={false}
            disabled={snoozing}
            onClick={() => onSnooze(notification, 24)}
          >
            {t("notifications.snooze24h")}
          </Menu.Item>
          <Menu.Item
            closeMenuOnClick={false}
            disabled={snoozing}
            onClick={() => onSnooze(notification, 48)}
          >
            {t("notifications.snooze48h")}
          </Menu.Item>
        </Group>
      )}
    </div>
  );
}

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
      notifications.show({ color: "red", title: t("common.error"), message: getErrorMessage(err) });
    }
  }

  async function handleSnooze(notification: AppNotification, hours: 24 | 48) {
    if (!isWateringPayload(notification.payload)) return;
    setSnoozingId(notification.id);
    try {
      await snoozeNotification(notification.payload.plantId, hours);
      await markNotificationRead(notification.id);
      removeItem(notification.id);
      notifications.show({
        color: "green",
        title: t("notifications.snoozed.title"),
        message: t("notifications.snoozed.message", {
          plantName: notification.payload.plantName,
          hours,
        }),
      });
    } catch (err) {
      notifications.show({ color: "red", title: t("common.error"), message: getErrorMessage(err) });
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
      notifications.show({ color: "red", title: t("common.error"), message: getErrorMessage(err) });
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
                snoozing={snoozingId === notification.id}
              />
            ))}
          </ScrollArea.Autosize>
        )}
      </Menu.Dropdown>
    </Menu>
  );
}
