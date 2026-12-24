import { useState } from "react";
import { Table, Group, Text, Anchor, Avatar, Tooltip, UnstyledButton } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { Device, PlantOverview } from "@/types";
import { formatInterval, formatTimeAgo } from "@/utils/time";
import { getBatteryTextColor } from "@/utils/readingColors";
import { getPlantThumbnailUrl } from "@/utils/plantDisplay";
import { getCalibrationDueReason } from "@/utils/device";
import FilterChip from "@/components/ui/FilterChip";
import IconEdit from "@/components/ui/icons/IconEdit";
import IconTrash from "@/components/ui/icons/IconTrash";
import IconCalibrate from "@/components/ui/icons/IconCalibrate";
import IconOffline from "@/components/ui/icons/IconOffline";

interface SensorTableRowProps {
  device: Device;
  /** The plant the sensor is in, which holds its battery and last reading. Null when the sensor has no plant. */
  plant: PlantOverview | null;
  onEdit: (device: Device) => void;
  onDelete: (device: Device) => void;
  onCalibrate: (device: Device) => void;
  onOpenPlant: (plantId: number) => void;
}

/** Shows one sensor in the Sensors table: its plant, battery, last reading and interval, and buttons to manage it. */
export default function SensorTableRow({
  device,
  plant,
  onEdit,
  onDelete,
  onCalibrate,
  onOpenPlant,
}: SensorTableRowProps) {
  const { t } = useTranslation();
  // A calibration stays current for a year, so the time the row was first shown is precise enough.
  const [shownAtMs] = useState(() => Date.now());
  const isCalibrationCurrent = getCalibrationDueReason(device, shownAtMs) == null;
  const isSilent = plant?.statuses.includes("OFFLINE") ?? false;
  const lastReading = formatTimeAgo(plant?.lastMeasuredAt ?? null, t);
  const emptyCell = <Text size="sm" c="dimmed">{t("common.emDash")}</Text>;

  return (
    <Table.Tr className="stacked-table__entry">
      <Table.Td className="stacked-table__title">
        <Group gap="xs">
          <Text fw={500} size="sm">
            {device.serialNumber}
          </Text>
          {isSilent && (
            <FilterChip variant="offline" icon={<IconOffline size={12} />} label={t("plantStatus.offline")} />
          )}
          {!isCalibrationCurrent && (
            <FilterChip
              variant="calibration"
              icon={<IconCalibrate size={12} />}
              label={t("devicesTab.calibrationRecommended")}
            />
          )}
        </Group>
      </Table.Td>
      <Table.Td data-label={t("devicesTab.columns.plant")}>
        {device.plantName && device.plantId != null ? (
          <UnstyledButton className="touch-target" onClick={() => onOpenPlant(device.plantId!)}>
            <Group gap="sm" wrap="nowrap">
              <Avatar src={plant ? getPlantThumbnailUrl(plant) : null} radius="sm" size={36} alt="" aria-hidden>
                {device.plantName.charAt(0).toUpperCase()}
              </Avatar>
              <Anchor size="sm" component="span">
                {device.plantName}
              </Anchor>
            </Group>
          </UnstyledButton>
        ) : (
          <Text size="sm" c="dimmed">
            {t("devicesTab.unassigned")}
          </Text>
        )}
      </Table.Td>
      <Table.Td data-label={t("devicesTab.columns.battery")}>
        {plant?.batteryPercent != null ? (
          <Text size="sm" style={{ color: getBatteryTextColor(plant.batteryPercent) }}>
            {plant.batteryPercent}%
          </Text>
        ) : emptyCell}
      </Table.Td>
      <Table.Td data-label={t("devicesTab.columns.lastReading")}>
        {lastReading ? (
          <Text size="sm" fw={isSilent ? 700 : undefined}>
            {lastReading}
          </Text>
        ) : emptyCell}
      </Table.Td>
      <Table.Td data-label={t("devicesTab.columns.interval")}>
        {device.humidityConfig ? formatInterval(device.humidityConfig.sleepDurationSeconds, t) : emptyCell}
      </Table.Td>
      <Table.Td className="stacked-table__actions">
        <Group gap={4} wrap="nowrap">
          {device.type === "humidity" && (
            <Tooltip
              label={isCalibrationCurrent ? t("devicesTab.calibrateSensor") : t("devicesTab.calibrateSensorRequired")}
              withArrow
            >
              <FilterChip
                variant={isCalibrationCurrent ? "healthy" : "calibration"}
                icon={<IconCalibrate size={12} />}
                label={t("devicesTab.calibrateSensor")}
                iconOnly
                expandLabel={false}
                onClick={() => onCalibrate(device)}
              />
            </Tooltip>
          )}
          <Tooltip label={t("devicesTab.editDevice")} withArrow>
            <FilterChip
              variant="edit"
              icon={<IconEdit size={12} />}
              label={t("devicesTab.editDevice")}
              iconOnly
              expandLabel={false}
              onClick={() => onEdit(device)}
            />
          </Tooltip>
          <Tooltip label={t("devicesTab.deleteDevice")} withArrow>
            <FilterChip
              variant="danger"
              icon={<IconTrash size={12} />}
              label={t("devicesTab.deleteDevice")}
              iconOnly
              expandLabel={false}
              onClick={() => onDelete(device)}
            />
          </Tooltip>
        </Group>
      </Table.Td>
    </Table.Tr>
  );
}
