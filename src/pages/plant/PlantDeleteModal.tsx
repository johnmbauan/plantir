import { Modal, Text, Button, Group } from "@mantine/core";
import { Trans, useTranslation } from "react-i18next";
import type { PlantOverview } from "@/types";
import { deletePlant } from "@/services/plantService";
import { showErrorToast, showSuccessToast } from "@/utils/toasts";

interface Props {
  opened: boolean;
  onClose: () => void;
  plant: PlantOverview | null;
  onDeleted: () => void;
}

export default function PlantDeleteModal({ opened, onClose, plant, onDeleted }: Props) {
  const { t } = useTranslation();

  const confirmDelete = async () => {
    if (!plant) return;
    try {
      await deletePlant(plant.id);
      showSuccessToast(t("plantDelete.success.title"), t("plantDelete.success.message"));
      onClose();
      onDeleted();
    } catch (err) {
      console.error(err);
      showErrorToast(err);
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t("plantDelete.title")}
      size="sm"
      closeButtonProps={{ "aria-label": t("common.close") }}
    >
      <Text size="sm" mb="lg">
        <Trans i18nKey="plantDelete.confirm" values={{ name: plant?.name }} components={{ bold: <b /> }} />
        <br />
        {t("plantDelete.unassignWarning")}
      </Text>
      <Group justify="flex-end" className="dialog-actions">
        <Button variant="default" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button color="red" onClick={confirmDelete}>
          {t("common.delete")}
        </Button>
      </Group>
    </Modal>
  );
}
