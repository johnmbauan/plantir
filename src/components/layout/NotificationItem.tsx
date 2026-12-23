import { Avatar, Group, Menu, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { isWateringPayload, type AppNotification } from "@/services/notificationService";
import { getThumbnailOrOriginalUrl, PLANT_IMAGES_BUCKET } from "@/utils/imageVariants";
import { formatTimeAgo } from "@/utils/time";
import { formatNotificationCopy, formatNotificationSummary } from "@/utils/notificationDisplay";
import { WATERING_COLOR } from "@/constants/plantStatus";
import "./NotificationItem.css";

/** Gets the coloured emoji shown for a notification that has no plant photo. */
function getNotificationFallbackAvatar(notification: AppNotification): { color: string; label: string } {
  if (notification.type === "watering") return { color: WATERING_COLOR, label: "💧" };
  if (notification.type === "offline") return { color: "red", label: "📡" };
  if (notification.type === "onboardingCompleted") return { color: "green", label: "🎉" };
  return { color: "green", label: "🌿" };
}

/** Names the lengths of time a watering reminder can be snoozed for, in hours. */
export type SnoozeHours = 24 | 48;

interface NotificationItemProps {
  notification: AppNotification;
  onSelect: (notification: AppNotification) => void;
  onSnooze: (notification: AppNotification, hours: SnoozeHours) => void;
  /** Whether this notification is being snoozed, which turns its snooze actions off. */
  isSnoozing: boolean;
}

/**
 * Shows one notification of the bell's menu: the plant photo or an emoji, the title, summary and
 * age, and for a watering reminder the rain hint and the snooze actions.
 */
export default function NotificationItem({ notification, onSelect, onSnooze, isSnoozing }: NotificationItemProps) {
  const { t } = useTranslation();
  const watering = isWateringPayload(notification.payload) ? notification.payload : null;
  const { title } = formatNotificationCopy(notification);
  const imageUrl = getThumbnailOrOriginalUrl(watering?.imageUrl ?? null, PLANT_IMAGES_BUCKET);
  const fallback = getNotificationFallbackAvatar(notification);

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
              {formatTimeAgo(notification.created_at, t) ?? ""}
            </Text>
          </Stack>
        </Group>
      </Menu.Item>
      {watering && (
        <Group gap={4} className="notification-item__snooze">
          <Menu.Item
            closeMenuOnClick={false}
            disabled={isSnoozing}
            onClick={() => onSnooze(notification, 24)}
          >
            {t("notifications.snooze24h")}
          </Menu.Item>
          <Menu.Item
            closeMenuOnClick={false}
            disabled={isSnoozing}
            onClick={() => onSnooze(notification, 48)}
          >
            {t("notifications.snooze48h")}
          </Menu.Item>
        </Group>
      )}
    </div>
  );
}
