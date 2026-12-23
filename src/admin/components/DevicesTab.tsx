import { useMemo, useState } from "react";
import { Table } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { fetchAdminDevicesPage, type AdminDeviceSortKey } from "@/admin/adminService";
import { AdminDeviceRow } from "@/admin/components/AdminDeviceRow";
import { AdminFilterHeader } from "@/admin/components/AdminFilterHeader";
import { AdminTabLayout } from "@/admin/components/AdminTabLayout";
import { SortableTh } from "@/components/ui/SortableTh";
import { TableLoadingRows } from "@/components/ui/TableLoadingRows";
import { TableEmptyRow } from "@/components/ui/TableEmptyRow";
import { TablePagination } from "@/admin/components/TablePagination";
import { ADMIN_PAGE_SIZE } from "@/admin/constants";
import {
  buildOwnerOptions,
  buildPlantOptions,
  buildSerialOptions,
} from "@/admin/filterOptions";
import { usePaginatedQuery } from "@/admin/hooks/usePaginatedQuery";
import { useAdminFilterOptions } from "@/admin/hooks/useAdminFilterOptions";
import { nextSortState, type SortDirection } from "@/utils/sort";

/** Shows every sensor in Plantir to an admin, with filters, sorting and pages. */
export function DevicesTab() {
  const { t } = useTranslation();
  const { filterOptions, refresh: refreshFilterOptions } = useAdminFilterOptions();

  const DEVICE_COLUMNS: { key: AdminDeviceSortKey; label: string }[] = [
    { key: "serialNumber", label: t("admin.devices.columns.serialNumber") },
    { key: "owner_email", label: t("admin.devices.columns.owner") },
    { key: "plantName", label: t("admin.devices.columns.plant") },
    { key: "type", label: t("admin.devices.columns.type") },
    { key: "lastHumidity", label: t("admin.devices.columns.humidity") },
    { key: "lastBattery", label: t("admin.devices.columns.battery") },
    { key: "lastSeenAt", label: t("admin.devices.columns.lastSeen") },
    { key: "firmwareVersion", label: t("admin.devices.columns.firmware") },
  ];
  const [selectedSerial, setSelectedSerial] = useState<string | null>(null);
  const [selectedOwner, setSelectedOwner] = useState<string | null>(null);
  const [selectedPlant, setSelectedPlant] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<AdminDeviceSortKey>("lastSeenAt");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [page, setPage] = useState(1);

  const query = useMemo(
    () => ({
      serialNumber: selectedSerial,
      ownerEmail: selectedOwner,
      plantName: selectedPlant,
      sortKey,
      sortDir,
      page,
      pageSize: ADMIN_PAGE_SIZE,
    }),
    [selectedSerial, selectedOwner, selectedPlant, sortKey, sortDir, page],
  );

  const { items, totalCount, loading, refresh, pagination } = usePaginatedQuery(query, fetchAdminDevicesPage, "admin.devices.loadError");

  const hasActiveFilters = selectedSerial || selectedOwner || selectedPlant;

  function handleRefresh() {
    void refresh();
    void refreshFilterOptions();
  }

  function handleSort(key: string) {
    const next = nextSortState(sortKey, sortDir, key as AdminDeviceSortKey);
    setSortKey(next.sortKey);
    setSortDir(next.sortDir);
    setPage(1);
  }

  function handleFilterChange(
    setter: (value: string | null) => void,
    value: string | null,
  ) {
    setter(value);
    setPage(1);
  }

  const header = (
    <AdminFilterHeader
      title={t("admin.devices.title")}
      filters={[
        {
          key: "serial",
          options: buildSerialOptions(filterOptions, t),
          value: selectedSerial,
          placeholder: t("admin.filters.allDevices"),
          widthPx: 200,
          onChange: (value) => handleFilterChange(setSelectedSerial, value),
        },
        {
          key: "owner",
          options: buildOwnerOptions(filterOptions, t),
          value: selectedOwner,
          placeholder: t("admin.filters.allOwners"),
          widthPx: 220,
          onChange: (value) => handleFilterChange(setSelectedOwner, value),
        },
        {
          key: "plant",
          options: buildPlantOptions(filterOptions, t),
          value: selectedPlant,
          placeholder: t("admin.filters.allPlants"),
          widthPx: 180,
          onChange: (value) => handleFilterChange(setSelectedPlant, value),
        },
      ]}
      refreshLabel={t("admin.devices.refreshLabel")}
      onRefresh={handleRefresh}
    />
  );

  const footer = (
    <TablePagination
      page={pagination.currentPage}
      totalPages={pagination.totalPages}
      rangeStart={pagination.rangeStart}
      rangeEnd={pagination.rangeEnd}
      totalItems={totalCount}
      loading={loading}
      onPageChange={setPage}
    />
  );

  return (
    <AdminTabLayout header={header} footer={footer}>
      <Table.ScrollContainer minWidth={900}>
        <Table verticalSpacing="sm">
          <Table.Thead>
            <Table.Tr>
              {DEVICE_COLUMNS.map((col) => (
                <SortableTh
                  key={col.key}
                  label={col.label}
                  columnKey={col.key}
                  activeKey={sortKey}
                  direction={sortDir}
                  onSort={handleSort}
                />
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {loading ? (
              <TableLoadingRows
                rowCount={ADMIN_PAGE_SIZE}
                columnCount={DEVICE_COLUMNS.length}
              />
            ) : items.length === 0 ? (
              <TableEmptyRow
                columnCount={DEVICE_COLUMNS.length}
                message={hasActiveFilters ? t("admin.devices.noMatch") : t("admin.devices.noneRegistered")}
              />
            ) : (
              items.map((device) => (
                <AdminDeviceRow
                  key={device.id}
                  device={device}
                  onOverrideCleared={() => void refresh()}
                />
              ))
            )}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </AdminTabLayout>
  );
}
