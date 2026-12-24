import { Button, Group, Modal, Skeleton, Stack, Text } from "@mantine/core";
import { IconTrash } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { PlantOverview } from "@/types";
import type { AsyncDataStatus } from "@/hooks/useAsyncData";
import PlantFormFields from "./plant-form/PlantFormFields";
import { usePlantForm } from "./plant-form/usePlantForm";
import { usePlantReadOnOpening } from "./plant-form/usePlantReadOnOpening";
import { PLANT_NOT_SHOWN_MESSAGE_KEYS } from "./plantNotShownMessageKeys";
import { DialogTitleWithSubtitle } from "@/components/ui/DialogTitleWithSubtitle";
import { FormActionsFooter } from "@/components/ui/FormActionsFooter";

interface PlantFormModalProps {
  opened: boolean;
  /**
   * The plant to edit as the page shows it, or null to add a new one.
   * Its name titles the dialog. The form starts from the plant as saved, which the dialog reads each time it opens.
   */
  plant: PlantOverview | null;
  onClose: () => void;
  /** Runs after the plant is saved and the dialog closed. */
  onSaved: () => void;
  /**
   * Asks to delete the plant being edited, once the person agreed to lose any unsaved changes.
   * Without it, the dialog shows no delete button.
   */
  onDelete?: () => void;
}

/** Names what the dialog shows in place of the form while it edits a plant it has not read yet. */
type PlantNotReadReason = "loading" | "loadFailed" | "notFound";

/** Finds why the form of a plant being edited cannot show yet, or returns null when it can. */
function getPlantNotReadReason(loadState: AsyncDataStatus, savedPlant: PlantOverview | null): PlantNotReadReason | null {
  if (loadState === "failed") return "loadFailed";
  if (loadState !== "ready") return "loading";
  return savedPlant == null ? "notFound" : null;
}

/** Shows, in place of the form, that the plant is still being read, or why it could not be. */
function PlantNotReadMessage({ reason, onRetry }: { reason: PlantNotReadReason; onRetry: () => void }) {
  const { t } = useTranslation();

  if (reason === "loading") {
    return (
      <Stack gap="md" pb="lg" aria-busy="true">
        <Skeleton h={72} />
        <Skeleton h={40} w="70%" />
        <Skeleton h={72} />
      </Stack>
    );
  }

  const messageKeys = PLANT_NOT_SHOWN_MESSAGE_KEYS[reason];
  return (
    <Stack align="flex-start" gap={6} pb="lg">
      <Text fw={600}>{t(messageKeys.title)}</Text>
      <Text>{t(messageKeys.description)}</Text>
      {reason === "loadFailed" && (
        <Button variant="default" mt="sm" onClick={onRetry}>
          {t("dashboard.loadFailed.retry")}
        </Button>
      )}
    </Stack>
  );
}

/** Lets the person add a plant, or change one, in a dialog. Editing also offers to delete the plant. */
export default function PlantFormModal({ opened, plant, onClose, onSaved, onDelete }: PlantFormModalProps) {
  const { t } = useTranslation();
  const isEditing = plant != null;
  const savedPlantReading = usePlantReadOnOpening(plant?.id ?? null, opened);
  const notReadReason = isEditing ? getPlantNotReadReason(savedPlantReading.loadState, savedPlantReading.plant) : null;
  const form = usePlantForm({
    plant: savedPlantReading.plant,
    isActive: opened && notReadReason == null,
    onSaved: () => {
      onClose();
      onSaved();
    },
  });

  // Until the form shows, there is nothing the person could lose.
  const requestClose = () => {
    if (notReadReason != null || form.confirmDiscardingChanges()) onClose();
  };

  // The delete confirmation takes the place of this dialog, so the changes would be lost without a word.
  const requestDelete = () => {
    if (form.confirmDiscardingChanges()) onDelete?.();
  };

  return (
    <Modal
      opened={opened}
      onClose={requestClose}
      title={
        isEditing ? (
          <DialogTitleWithSubtitle title={t("plantForm.editTitle")} subtitle={plant.name} />
        ) : (
          t("plantForm.addTitle")
        )
      }
      size="lg"
      closeButtonProps={{ "aria-label": t("common.close") }}
      styles={{ body: { paddingBottom: 0 } }}
    >
      {notReadReason != null ? (
        <PlantNotReadMessage reason={notReadReason} onRetry={savedPlantReading.retry} />
      ) : (
        <Stack gap="md">
          <PlantFormFields form={form} />
          {isEditing && onDelete && (
            <Group>
              <Button
                variant="subtle"
                color="red"
                size="compact-sm"
                leftSection={<IconTrash size={16} />}
                onClick={requestDelete}
                disabled={form.saving}
              >
                {t("plantForm.deletePlant")}
              </Button>
            </Group>
          )}
          <FormActionsFooter
            helperText={!form.canSave ? t("plantForm.nameRequired") : undefined}
            submitLabel={isEditing ? t("plantForm.saveSubmit") : t("plantForm.addSubmit")}
            canSubmit={form.canSave && form.isDirty}
            saving={form.saving}
            onCancel={requestClose}
            onSubmit={() => void form.save()}
          />
        </Stack>
      )}
    </Modal>
  );
}
