import { Divider, Group, Select, Stack, Switch, Text, TextInput, Tooltip, UnstyledButton } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { PotDepthClass } from "@/types";
import { isPotDepthClass } from "@/constants/potDepth";
import { SpeciesSection } from "@/components/plant-form/SpeciesSection";
import { PhotoSection } from "@/components/plant-form/PhotoSection";
import type { PlantForm } from "@/components/plant-form/usePlantForm";

/**
 * Shows the fields of the form that adds or edits a plant: its name, whether it lives outdoors,
 * the height of its pot, its species and its photo. The buttons that save or cancel belong to the owner.
 */
export default function PlantFormFields({ form }: { form: PlantForm }) {
  const { t } = useTranslation();
  const { species, saving } = form;

  const potDepthOptions: { value: PotDepthClass | ""; label: string }[] = [
    { value: "", label: t("potDepth.notSure") },
    { value: "compact", label: t("potDepth.compact") },
    { value: "small", label: t("potDepth.small") },
    { value: "medium", label: t("potDepth.medium") },
    { value: "large", label: t("potDepth.large") },
    { value: "deep", label: t("potDepth.deep") },
    { value: "in_ground", label: t("potDepth.inGround") },
  ];

  return (
    <Stack gap="md">
      <TextInput
        label={t("plantForm.name")}
        description={t("plantForm.nameDescription")}
        placeholder={t("plantForm.namePlaceholder")}
        value={form.name}
        onChange={(event) => form.setName(event.target.value)}
        required
      />

      <Switch
        label={t("plantForm.outdoorLabel")}
        description={t("plantForm.outdoorDescription")}
        checked={form.isOutdoor}
        onChange={(event) => form.setIsOutdoor(event.currentTarget.checked)}
        disabled={saving}
      />

      <Stack gap={4}>
        <Group gap={6} wrap="nowrap">
          <Text size="sm" fw={500}>
            {t("plantForm.potHeight")}
          </Text>
          <Tooltip
            label={t("potDepth.tooltip")}
            multiline
            w={320}
            withArrow
            events={{ hover: true, focus: true, touch: true }}
          >
            <UnstyledButton
              className="touch-target"
              c="dimmed"
              style={{ display: "inline-flex", cursor: "help" }}
              aria-label={t("plantForm.potHeightWhyAria")}
            >
              <IconInfoCircle size={16} />
            </UnstyledButton>
          </Tooltip>
        </Group>
        <Select
          aria-label={t("plantForm.potHeightAria")}
          description={t("plantForm.potHeightDescription")}
          data={potDepthOptions}
          value={form.potDepthClass ?? ""}
          onChange={(value) => form.setPotDepthClass(isPotDepthClass(value) ? value : null)}
          allowDeselect={false}
          disabled={saving}
        />
      </Stack>

      <Divider label={t("plantForm.speciesSectionTitle")} labelPosition="center" mt={10} />
      <Text size="xs" c="dimmed">{t("plantForm.speciesSectionDescription")}</Text>
      <SpeciesSection
        speciesQuery={species.speciesQuery}
        speciesResults={species.speciesResults}
        selectedSpeciesId={species.selectedSpeciesId}
        selectedSpecies={species.selectedSpecies}
        speciesSearchLoading={species.speciesSearchLoading}
        speciesDetailLoading={species.speciesDetailLoading}
        speciesError={species.speciesError}
        saving={saving}
        onSearchChange={species.handleSpeciesSearchChange}
        onSelect={species.handleSpeciesSelect}
        onRejectSpecies={species.clearSpeciesSelection}
      />

      <Divider label={t("plantForm.photoSectionTitle")} labelPosition="center" mt={10} />
      <Text size="xs" c="dimmed">{t("plantForm.photoSectionDescription")}</Text>
      <PhotoSection
        previewSrc={form.previewSrc}
        useSpeciesImage={species.useSpeciesImage}
        speciesImageAvailable={form.speciesImageAvailable}
        imageFile={form.imageFile}
        resetFileRef={form.resetFileRef}
        saving={saving}
        onPhotoSourceChange={form.choosePhotoSource}
        onFileChange={form.chooseImageFile}
      />
    </Stack>
  );
}
