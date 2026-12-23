import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import {
  fetchFirmwareChannels,
  fetchFirmwareReleases,
  type FirmwareChannel,
  type FirmwareRelease,
} from "@/admin/adminService";
import { useAsyncData } from "@/hooks/useAsyncData";
import { showErrorToast } from "@/utils/toasts";

/** Holds every firmware release and the release each board's fleet follows. */
interface FirmwareData {
  releases: FirmwareRelease[];
  channels: FirmwareChannel[];
}

/**
 * Loads the firmware releases and fleet channels for the Firmware tab. The lists on screen stay
 * while they reload, and a failed load shows a toast instead of throwing.
 */
export function useFirmwareTab() {
  const { t } = useTranslation();

  const loadFirmware = useCallback(async (): Promise<FirmwareData> => {
    try {
      const [releases, channels] = await Promise.all([fetchFirmwareReleases(), fetchFirmwareChannels()]);
      return { releases, channels };
    } catch (err) {
      showErrorToast(err, t("admin.firmware.loadError"));
      throw err;
    }
  }, [t]);
  const { data, isLoading, reload } = useAsyncData(loadFirmware, { keepsDataWhileLoading: true });

  return { releases: data?.releases ?? [], channels: data?.channels ?? [], loading: isLoading, refresh: reload };
}
