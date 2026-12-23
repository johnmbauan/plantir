import { useCallback } from "react";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import {
  fetchAdminFilterOptions,
  type AdminFilterOptions,
} from "@/admin/adminService";
import { useAsyncData } from "@/hooks/useAsyncData";
import { getErrorMessage } from "@/utils/error";

const EMPTY_FILTER_OPTIONS: AdminFilterOptions = {
  serials: [],
  owners: [],
  plants: [],
  hasUnassignedOwner: false,
  hasUnassignedPlant: false,
};

/**
 * Loads the serial numbers, owners and plants the admin tables can filter by. The options on
 * screen stay while they reload and when a reload fails, which shows a toast.
 */
export function useAdminFilterOptions() {
  const { t } = useTranslation();

  const loadFilterOptions = useCallback(async () => {
    try {
      return await fetchAdminFilterOptions();
    } catch (err) {
      notifications.show({ color: "red", title: t("admin.filtersLoadError"), message: getErrorMessage(err) });
      throw err;
    }
  }, [t]);
  const { data, isLoading, reload } = useAsyncData(loadFilterOptions, { keepsDataWhileLoading: true });

  return { filterOptions: data ?? EMPTY_FILTER_OPTIONS, loading: isLoading, refresh: reload };
}
