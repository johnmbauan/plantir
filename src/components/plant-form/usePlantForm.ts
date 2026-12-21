import { useEffect, useRef, useState } from "react";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import type { EnrichedPlant, PotDepthClass } from "@/types";
import { createPlant, deletePlantImage, updatePlant, uploadPlantImage } from "@/services/plantService";
import { getErrorMessage } from "@/utils/error";
import { usePlantSpeciesSelection } from "@/components/plant-form/usePlantSpeciesSelection";
import { usePlantPreviewSource } from "@/components/plant-form/usePlantPreviewSource";

/** Holds the values of the form when it opened, to tell whether the person changed anything. */
interface PlantFormSnapshot {
  name: string;
  isOutdoor: boolean;
  potDepthClass: PotDepthClass | null;
  selectedSpeciesId: string | null;
  selectedSpeciesDbId: number | null;
  useSpeciesImage: boolean;
  existingImageUrl: string | null;
}

interface UsePlantFormOptions {
  /** The plant to edit, or null to add a new one. */
  plant: EnrichedPlant | null;
  /** Whether the form is on screen. It starts again from the plant each time it becomes active. */
  isActive: boolean;
  /** Runs once the plant is saved and the person was told so. */
  onSaved: () => void;
}

/** Holds what the form of a plant shows and lets the person change. The form fields and their owners share it. */
export type PlantForm = ReturnType<typeof usePlantForm>;

/**
 * Keeps the values of the form that adds or edits a plant, tells whether they can be saved, and saves them.
 * Saving also uploads a new photo, or uses the photo of the species, and removes the photo it replaces.
 */
export function usePlantForm({ plant, isActive, onSaved }: UsePlantFormOptions) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [isOutdoor, setIsOutdoor] = useState(false);
  const [potDepthClass, setPotDepthClass] = useState<PotDepthClass | null>(null);
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [initialSnapshot, setInitialSnapshot] = useState<PlantFormSnapshot | null>(null);
  const resetFileRef = useRef<(() => void) | null>(null);

  const species = usePlantSpeciesSelection({ opened: isActive });
  const { selectedSpecies, selectedSpeciesId, useSpeciesImage, setUseSpeciesImage, initializeSpecies } = species;

  const previewSrc = usePlantPreviewSource({
    existingImageUrl,
    imageFile,
    useSpeciesImage,
    speciesImageUrl: selectedSpecies?.imageUrl,
  });
  const canSave = Boolean(name.trim());
  const speciesImageAvailable = Boolean(selectedSpecies?.imageUrl);
  const isDirty = Boolean(
    imageFile
    || !initialSnapshot
    || initialSnapshot.name !== name.trim()
    || initialSnapshot.isOutdoor !== isOutdoor
    || initialSnapshot.potDepthClass !== potDepthClass
    || initialSnapshot.selectedSpeciesId !== selectedSpeciesId
    || initialSnapshot.selectedSpeciesDbId !== (selectedSpecies?.id ?? null)
    || initialSnapshot.useSpeciesImage !== useSpeciesImage
    || initialSnapshot.existingImageUrl !== existingImageUrl,
  );

  useEffect(() => {
    if (!isActive) return;

    setName(plant?.name ?? "");
    setIsOutdoor(plant?.is_outdoor ?? false);
    setPotDepthClass(plant?.potDepthClass ?? null);
    setExistingImageUrl(plant?.image_url ?? null);
    initializeSpecies(plant);
    setImageFile(null);
    resetFileRef.current?.();
    setInitialSnapshot({
      name: plant?.name.trim() ?? "",
      isOutdoor: plant?.is_outdoor ?? false,
      potDepthClass: plant?.potDepthClass ?? null,
      selectedSpeciesId: plant?.species?.sourceSpeciesId ?? null,
      selectedSpeciesDbId: plant?.species?.id ?? plant?.speciesId ?? null,
      useSpeciesImage: false,
      existingImageUrl: plant?.image_url ?? null,
    });
  }, [isActive, plant, initializeSpecies]);

  /** Uses the photo of the species, or goes back to a photo of the person's own. */
  function choosePhotoSource(source: "species" | "custom") {
    if (source === "species" && speciesImageAvailable) {
      setUseSpeciesImage(true);
      setImageFile(null);
      resetFileRef.current?.();
      return;
    }
    setUseSpeciesImage(false);
  }

  /** Uses a photo the person picked from their device. */
  function chooseImageFile(file: File | null) {
    setUseSpeciesImage(false);
    setImageFile(file);
  }

  /** Asks before throwing away changes, and returns whether the form may close. It never closes while saving. */
  function confirmDiscardingChanges(): boolean {
    if (saving) return false;
    return !isDirty || window.confirm(t("common.discardUnsavedChanges"));
  }

  /** Finds the address of the photo to save: the species photo, a new upload, or the photo the plant had. */
  async function savePhoto(): Promise<string | null> {
    if (useSpeciesImage && selectedSpecies?.imageUrl) {
      if (existingImageUrl && existingImageUrl !== selectedSpecies.imageUrl) {
        await deletePlantImage(existingImageUrl);
      }
      return selectedSpecies.imageUrl;
    }
    if (imageFile) {
      await deletePlantImage(existingImageUrl);
      return uploadPlantImage(imageFile);
    }
    return existingImageUrl;
  }

  /** Saves the plant and tells the person. When saving fails it says why, and the form keeps its values. */
  async function save() {
    if (!canSave || !isDirty) return;
    setSaving(true);
    try {
      const trimmedName = name.trim();
      const imageUrl = await savePhoto();
      const speciesId = selectedSpecies?.id ?? null;

      if (plant) {
        await updatePlant(plant.id, trimmedName, imageUrl, speciesId, isOutdoor, potDepthClass);
      } else {
        await createPlant(trimmedName, imageUrl, speciesId, isOutdoor, potDepthClass);
      }

      notifications.show({
        color: "green",
        title: t("common.saved"),
        message: plant ? t("plantForm.updatedMessage") : t("plantForm.createdMessage"),
      });
      onSaved();
    } catch (error) {
      console.error(error);
      notifications.show({ color: "red", title: t("common.error"), message: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  return {
    name,
    setName,
    isOutdoor,
    setIsOutdoor,
    potDepthClass,
    setPotDepthClass,
    imageFile,
    previewSrc,
    resetFileRef,
    species,
    speciesImageAvailable,
    saving,
    canSave,
    isDirty,
    choosePhotoSource,
    chooseImageFile,
    confirmDiscardingChanges,
    save,
  };
}
