import { useMemo, useState } from "react";
import { Table, Button, Stack, Text } from "@mantine/core";
import { IconCpu } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { Device, PlantOverview } from "@/types";
import { nextSortState, type SortDirection } from "@/utils/sort";
import { SortableTh } from "@/components/ui/SortableTh";
import { TableLoadingRows } from "@/components/ui/TableLoadingRows";
import SensorTableRow from "./SensorTableRow";
import { sortDevicesByColumn, type SensorSortKey } from "./utils";

/** Holds how many columns the table has: the five below and the buttons. */
const COLUMN_COUNT = 6;

/** Holds a column of the Sensors table. A column without a sort key cannot be sorted. */
interface SensorColumn {
  label: string;
  sortKey?: SensorSortKey;
}

interface SensorsTableProps {
  /** Holds the sensors to show, already narrowed by the search. */
  devices: Device[];
  /** Says whether the person has no sensors at all, so the table offers to set up the first one. */
  hasNoSensors: boolean;
  isLoading: boolean;
  plants: PlantOverview[];
  onEdit: (device: Device) => void;
  onDelete: (device: Device) => void;
  onCalibrate: (device: Device) => void;
  onOpenPlant: (plantId: number) => void;
  onSetUpSensor: () => void;
}

/**
 * Shows the person's sensors in a table they can sort by serial number, plant or interval.
 * With no sensors yet, it offers to set up the first one; when the search matches none, it says so.
 */
export default function SensorsTable({
  devices,
  hasNoSensors,
  isLoading,
  plants,
  onEdit,
  onDelete,
  onCalibrate,
  onOpenPlant,
  onSetUpSensor,
}: SensorsTableProps) {
  const { t } = useTranslation();
  const [sortKey, setSortKey] = useState<SensorSortKey>("serial");
  const [sortDir, setSortDir] = useState<SortDirection>("asc");

  const columns: SensorColumn[] = [
    { sortKey: "serial", label: t("devicesTab.columns.serialNumber") },
    { sortKey: "plant", label: t("devicesTab.columns.plant") },
    { label: t("devicesTab.columns.battery") },
    { label: t("devicesTab.columns.lastReading") },
    { sortKey: "interval", label: t("devicesTab.columns.interval") },
  ];

  const plantById = useMemo(() => new Map(plants.map((plant) => [plant.id, plant])), [plants]);
  const sortedDevices = useMemo(() => sortDevicesByColumn(devices, sortKey, sortDir), [devices, sortKey, sortDir]);

  const handleSort = (key: string) => {
    const next = nextSortState(sortKey, sortDir, key as SensorSortKey);
    setSortKey(next.sortKey);
    setSortDir(next.sortDir);
  };

  return (
    <Table.ScrollContainer minWidth={760} className="stacked-table">
      <Table verticalSpacing="sm">
        <Table.Thead>
          <Table.Tr>
            {columns.map((column) => column.sortKey ? (
              <SortableTh
                key={column.label}
                label={column.label}
                columnKey={column.sortKey}
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
              />
            ) : (
              <Table.Th key={column.label} className="stacked-table__unsortable">{column.label}</Table.Th>
            ))}
            <Table.Th w={100} className="stacked-table__actions">{t("devicesTab.columns.actions")}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {isLoading ? (
            <TableLoadingRows rowCount={4} columnCount={COLUMN_COUNT} />
          ) : sortedDevices.length === 0 ? (
            <Table.Tr>
              <Table.Td colSpan={COLUMN_COUNT}>
                <Stack align="center" gap="xs" py="xl">
                  {hasNoSensors ? (
                    <>
                      <Text fw={500}>{t("devicesTab.emptyTitle")}</Text>
                      <Text size="sm" c="dimmed" ta="center" maw={360}>
                        {t("devicesTab.emptyDescription")}
                      </Text>
                      <Button
                        size="sm"
                        mt="xs"
                        leftSection={<IconCpu size={14} />}
                        onClick={onSetUpSensor}
                      >
                        {t("devicesTab.registerFirstDevice")}
                      </Button>
                    </>
                  ) : (
                    <Text size="sm" c="dimmed">{t("devicesTab.noSearchMatch")}</Text>
                  )}
                </Stack>
              </Table.Td>
            </Table.Tr>
          ) : (
            sortedDevices.map((device) => (
              <SensorTableRow
                key={device.id}
                device={device}
                plant={device.plantId != null ? (plantById.get(device.plantId) ?? null) : null}
                onEdit={onEdit}
                onDelete={onDelete}
                onCalibrate={onCalibrate}
                onOpenPlant={onOpenPlant}
              />
            ))
          )}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
