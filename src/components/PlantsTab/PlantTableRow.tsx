import {
  Table,
  Group,
  Text,
  Anchor,
  Avatar,
  Tooltip,
} from "@mantine/core";
import { IconSun } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { EnrichedPlant } from "@/types";
import PlantStatusChips from "@/components/shared/PlantStatusChips";
import FilterChip from "@/components/shared/FilterChip";
import IconEdit from "@/components/icons/IconEdit";
import IconTrash from "@/components/icons/IconTrash";
import { capitalizeFirstLetter } from "@/utils/text";
import { plantThumbnailUrl, speciesLabel } from "@/utils/plantDisplay";

interface PlantTableRowProps {
  plant: EnrichedPlant;
  onEdit: (plant: EnrichedPlant) => void;
  onDelete: (plant: EnrichedPlant) => void;
  onOpenDevice: (deviceId: number) => void;
  onAssignDevice: () => void;
}

export default function PlantTableRow({
  plant,
  onEdit,
  onDelete,
  onOpenDevice,
  onAssignDevice,
}: PlantTableRowProps) {
  const { t } = useTranslation();
  const thumbnail = plantThumbnailUrl(plant);
  const species = speciesLabel(plant);

  return (
    <Table.Tr className="stacked-table__entry">
      <Table.Td className="stacked-table__title">
        <Group gap="sm" wrap="nowrap">
          <Avatar src={thumbnail} radius="sm" size={36} alt="">
            {plant.name.charAt(0).toUpperCase()}
          </Avatar>
          <div>
            <Group gap={6} wrap="nowrap">
              <Text className="plant-name" lineClamp={1}>
                {plant.name}
              </Text>
              {plant.is_outdoor && (
                <Tooltip label={t("plantsTab.outdoorPlant")} withArrow>
                  <Text component="span" display="inline-flex" lh={0} role="img" aria-label={t("plantsTab.outdoorPlant")}>
                    <IconSun size={14} color="var(--terracotta-500)" />
                  </Text>
                </Tooltip>
              )}
            </Group>
            {species && (
              <Text size="xs" c="dimmed" lineClamp={1}>
                {capitalizeFirstLetter(species)}
              </Text>
            )}
          </div>
        </Group>
      </Table.Td>
      <Table.Td data-label={t("plantsTab.columns.status")}>
        <Group gap={4}>
          <PlantStatusChips statuses={plant.statuses} expanded />
        </Group>
      </Table.Td>
      <Table.Td data-label={t("plantsTab.columns.moisture")}>
        {plant.humidityPercent != null ? (
          <Group gap={4} wrap="nowrap">
            <Text size="sm" fw={500}>
              {plant.humidityPercent}%
            </Text>
            {plant.threshold != null && (
              <Text size="xs" c="dimmed">
                / {plant.threshold}%
              </Text>
            )}
          </Group>
        ) : (
          <Text size="sm" c="dimmed">
            —
          </Text>
        )}
      </Table.Td>
      <Table.Td data-label={t("plantsTab.columns.assignedDevice")}>
        {plant.serialNumber && plant.deviceId ? (
          <Anchor
            component="button"
            type="button"
            className="touch-target"
            size="sm"
            onClick={() => onOpenDevice(plant.deviceId!)}
          >
            {plant.serialNumber}
          </Anchor>
        ) : (
          <Group gap={6} wrap="nowrap">
            <Text size="sm" c="dimmed">
              {t("common.none")}
            </Text>
            <Anchor component="button" type="button" className="touch-target" size="sm" onClick={onAssignDevice}>
              {t("plantsTab.assign")}
            </Anchor>
          </Group>
        )}
      </Table.Td>
      <Table.Td className="stacked-table__actions">
        <Group gap={4} wrap="nowrap">
          <Tooltip label={t("plantsTab.editPlant")} withArrow>
            <FilterChip
              variant="edit"
              icon={<IconEdit size={12} />}
              label={t("plantsTab.editPlant")}
              iconOnly
              expandLabel={false}
              onClick={() => onEdit(plant)}
            />
          </Tooltip>
          <Tooltip label={t("plantsTab.deletePlant")} withArrow>
            <FilterChip
              variant="danger"
              icon={<IconTrash size={12} />}
              label={t("plantsTab.deletePlant")}
              iconOnly
              expandLabel={false}
              onClick={() => onDelete(plant)}
            />
          </Tooltip>
        </Group>
      </Table.Td>
    </Table.Tr>
  );
}
