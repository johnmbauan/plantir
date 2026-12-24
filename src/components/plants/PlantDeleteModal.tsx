import { Trans, useTranslation } from "react-i18next";
import type { PlantOverview } from "@/types";
import { deletePlant } from "@/services/plantService";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";
import { showSuccessToast } from "@/utils/toasts";

interface Props {
  opened: boolean;
  onClose: () => void;
  plant: PlantOverview | null;
  onDeleted: () => void;
}

/** Asks the person to confirm deleting a plant, then deletes it and says so. */
export default function PlantDeleteModal({ opened, onClose, plant, onDeleted }: Props) {
  const { t } = useTranslation();

  const deleteChosenPlant = async () => {
    if (!plant) return;
    await deletePlant(plant.id);
    showSuccessToast(t("plantDelete.success.title"), t("plantDelete.success.message"));
    onClose();
    onDeleted();
  };

  return (
    <ConfirmDeleteModal opened={opened} title={t("plantDelete.title")} onClose={onClose} onConfirm={deleteChosenPlant}>
      <Trans i18nKey="plantDelete.confirm" values={{ name: plant?.name }} components={{ bold: <b /> }} />
      <br />
      {t("plantDelete.unassignWarning")}
    </ConfirmDeleteModal>
  );
}
