import { Trans, useTranslation } from "react-i18next";
import type { Device } from "@/types";
import { deleteDevice } from "@/services/deviceService";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";
import { showSuccessToast } from "@/utils/toasts";

interface Props {
  opened: boolean;
  onClose: () => void;
  device: Device | null;
  onDeleted: () => void;
}

/** Asks the person to confirm deleting a sensor, then deletes it and says so. */
export default function DeviceDeleteModal({ opened, onClose, device, onDeleted }: Props) {
  const { t } = useTranslation();

  const deleteChosenDevice = async () => {
    if (!device) return;
    await deleteDevice(device.id);
    showSuccessToast(t("deviceDelete.success.title"), t("deviceDelete.success.message"));
    onClose();
    onDeleted();
  };

  return (
    <ConfirmDeleteModal opened={opened} title={t("deviceDelete.title")} onClose={onClose} onConfirm={deleteChosenDevice}>
      <Trans i18nKey="deviceDelete.confirm" values={{ serialNumber: device?.serialNumber }} components={{ bold: <b /> }} />
      <br />
      {t("deviceDelete.warning")}
    </ConfirmDeleteModal>
  );
}
