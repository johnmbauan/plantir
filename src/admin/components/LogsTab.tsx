import { useMemo, useState } from "react";
import { Table } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { fetchAdminLogsPage, type AdminLogSortKey } from "@/admin/adminService";
import { AdminLogRow } from "@/admin/components/AdminLogRow";
import { AdminTabLayout } from "@/admin/components/AdminTabLayout";
import { AdminFilterHeader } from "@/admin/components/AdminFilterHeader";
import { SortableTh } from "@/components/ui/SortableTh";
import { TableLoadingRows } from "@/components/ui/TableLoadingRows";
import { TableEmptyRow } from "@/components/ui/TableEmptyRow";
import { TablePagination } from "@/admin/components/TablePagination";
import { ADMIN_PAGE_SIZE } from "@/admin/constants";
import {
  buildLevelOptions,
  buildOwnerOptions,
  buildSerialOptions,
  isAdminLogLevel,
} from "@/admin/filterOptions";
import { useAdminFilterOptions } from "@/admin/hooks/useAdminFilterOptions";
import { usePaginatedQuery } from "@/admin/hooks/usePaginatedQuery";
import { nextSortState, type SortDirection } from "@/utils/sort";

/** Shows the sensors' logs to an admin, with filters, sorting and pages. */
export function LogsTab() {
  const { t } = useTranslation();
  const { filterOptions, refresh: refreshFilterOptions } = useAdminFilterOptions();

  const LOG_COLUMNS: { key: AdminLogSortKey; label: string }[] = [
    { key: "createdAt", label: t("admin.logs.columns.timestamp") },
    { key: "serialNumber", label: t("admin.logs.columns.serial") },
    { key: "level", label: t("admin.logs.columns.level") },
    { key: "message", label: t("admin.logs.columns.message") },
  ];
  const [selectedSerial, setSelectedSerial] = useState<string | null>(null);
  const [selectedOwner, setSelectedOwner] = useState<string | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<AdminLogSortKey>("createdAt");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [page, setPage] = useState(1);

  const query = useMemo(
    () => ({
      serialNumber: selectedSerial,
      ownerEmail: selectedOwner,
      level: isAdminLogLevel(selectedLevel) ? selectedLevel : null,
      sortKey,
      sortDir,
      page,
      pageSize: ADMIN_PAGE_SIZE,
    }),
    [selectedSerial, selectedOwner, selectedLevel, sortKey, sortDir, page],
  );

  const { items, totalCount, loading, refresh, pagination } = usePaginatedQuery(query, fetchAdminLogsPage, "admin.logs.loadError");

  const hasActiveFilters = selectedSerial || selectedOwner || selectedLevel;

  function handleRefresh() {
    void refresh();
    void refreshFilterOptions();
  }

  function handleSort(key: string) {
    const next = nextSortState(sortKey, sortDir, key as AdminLogSortKey);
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
      title={t("admin.logs.title")}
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
          key: "level",
          options: buildLevelOptions(t),
          value: selectedLevel,
          placeholder: t("admin.filters.allLevels"),
          widthPx: 140,
          onChange: (value) => handleFilterChange(setSelectedLevel, value),
        },
      ]}
      refreshLabel={t("admin.logs.refreshLabel")}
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
      <Table.ScrollContainer minWidth={600}>
        <Table verticalSpacing="sm">
          <Table.Thead>
            <Table.Tr>
              {LOG_COLUMNS.map((col) => (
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
                columnCount={LOG_COLUMNS.length}
              />
            ) : items.length === 0 ? (
              <TableEmptyRow
                columnCount={LOG_COLUMNS.length}
                message={hasActiveFilters ? t("admin.logs.noMatch") : t("admin.logs.noneFound")}
              />
            ) : (
              items.map((log) => (
                <AdminLogRow key={log.id} log={log} />
              ))
            )}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </AdminTabLayout>
  );
}
