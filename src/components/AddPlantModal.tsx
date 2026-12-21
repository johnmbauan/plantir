import { Modal, Stack } from "@mantine/core";
import { useTranslation } from "react-i18next";
import PlantFormFields from "@/components/plant-form/PlantFormFields";
import { usePlantForm } from "@/components/plant-form/usePlantForm";
import { FormModalFooter } from "@/components/shared/FormModalFooter";

interface AddPlantModalProps {
  opened: boolean;
  onClose: () => void;
  /** Runs after the new plant is saved and the dialog closed. */
  onAdded: () => void;
}

/** Lets the person add a plant in a dialog. A plant is edited on its own page instead. */
export default function AddPlantModal({ opened, onClose, onAdded }: AddPlantModalProps) {
  const { t } = useTranslation();
  const form = usePlantForm({
    plant: null,
    isActive: opened,
    onSaved: () => {
      onClose();
      onAdded();
    },
  });

  const requestClose = () => {
    if (form.confirmDiscardingChanges()) onClose();
  };

  return (
    <Modal
      opened={opened}
      onClose={requestClose}
      title={t("plantForm.addTitle")}
      size="lg"
      closeButtonProps={{ "aria-label": t("common.close") }}
      styles={{ body: { paddingBottom: 0 } }}
    >
      <Stack gap="md">
        <PlantFormFields form={form} />
        <FormModalFooter
          helperText={!form.canSave ? t("plantForm.nameRequired") : undefined}
          submitLabel={t("plantForm.addSubmit")}
          canSubmit={form.canSave && form.isDirty}
          saving={form.saving}
          onCancel={requestClose}
          onSubmit={() => void form.save()}
        />
      </Stack>
    </Modal>
  );
}
