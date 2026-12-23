import { useState } from "react";
import { Button, Skeleton, Stack, Text } from "@mantine/core";
import { IconTrash } from "@tabler/icons-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { PLANTS_PATH, buildPlantPagePath } from "@/constants/routes";
import PlantDeleteModal from "./PlantDeleteModal";
import PlantFormFields from "@/components/plants/plant-form/PlantFormFields";
import { usePlantForm } from "@/components/plants/plant-form/usePlantForm";
import { FormActionsFooter } from "@/components/ui/FormActionsFooter";
import PlantPageMessage, { BackLink } from "@/pages/plant/PlantPageMessage";
import { usePlantForEditing } from "@/pages/plant/usePlantForEditing";
import "@/pages/plant/PlantPage.css";

/**
 * Lets the person change a plant on a page of its own, and delete it.
 * Saving or cancelling goes back to the plant's page; deleting goes to the list of plants.
 */
export default function PlantEditPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const plantId = Number(useParams().plantId);
  const plantPagePath = buildPlantPagePath(plantId);
  const { plant, loadState, retry } = usePlantForEditing(plantId);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const form = usePlantForm({ plant, isActive: plant != null, onSaved: () => navigate(plantPagePath) });
  const backToPlants = <BackLink to={PLANTS_PATH} label={t("plantPage.backToPlants")} />;

  if (loadState === "loading") {
    return (
      <div className="plant-page plant-edit-page" aria-busy="true">
        {backToPlants}
        <Skeleton h={40} w="50%" />
        <Skeleton h={480} radius="md" />
      </div>
    );
  }

  if (loadState === "failed") {
    return (
      <PlantPageMessage
        backLink={backToPlants}
        title={t("plantPage.loadFailedTitle")}
        description={t("plantPage.loadFailedDescription")}
        action={<Button variant="default" onClick={retry}>{t("dashboard.loadFailed.retry")}</Button>}
      />
    );
  }

  if (!plant) {
    return (
      <PlantPageMessage
        backLink={backToPlants}
        title={t("plantPage.notFoundTitle")}
        description={t("plantPage.notFoundDescription")}
        action={<Button component={Link} to={PLANTS_PATH} variant="default">{t("notFound.goToPlants")}</Button>}
      />
    );
  }

  const cancel = () => {
    if (form.confirmDiscardingChanges()) navigate(plantPagePath);
  };

  return (
    <div className="plant-page plant-edit-page">
      <BackLink to={plantPagePath} label={plant.name} />
      <h1 className="plant-page__page-title">{t("plantPage.editTitle", { name: plant.name })}</h1>

      <section className="plant-page__card" aria-label={t("plantPage.editTitle", { name: plant.name })}>
        <PlantFormFields form={form} />
        <FormActionsFooter
          helperText={!form.canSave ? t("plantForm.nameRequired") : undefined}
          submitLabel={t("plantForm.saveSubmit")}
          canSubmit={form.canSave && form.isDirty}
          saving={form.saving}
          onCancel={cancel}
          onSubmit={() => void form.save()}
          sticky={false}
        />
      </section>

      <section className="plant-page__card" aria-labelledby="plant-delete-title">
        <h2 id="plant-delete-title" className="plant-page__card-title">{t("plantForm.deletePlant")}</h2>
        <Stack align="flex-start" gap="md">
          <Text>{t("plantPage.deleteBody")}</Text>
          <Button
            variant="outline"
            color="red"
            leftSection={<IconTrash size={16} />}
            onClick={() => setIsDeleteDialogOpen(true)}
            disabled={form.saving}
          >
            {t("plantPage.deleteNamed", { name: plant.name })}
          </Button>
        </Stack>
      </section>

      <PlantDeleteModal
        opened={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        plant={plant}
        onDeleted={() => navigate(PLANTS_PATH)}
      />
    </div>
  );
}
