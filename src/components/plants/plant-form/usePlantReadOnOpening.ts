import { useCallback, useState } from "react";
import { useAsyncData } from "@/hooks/useAsyncData";
import { fetchPlant } from "@/services/plantService";

/**
 * Reads a plant again each time the dialog that edits it opens, so the form starts from what is saved.
 * The copy on the page can be out of date, for example when the page failed to load the plant again after the last save,
 * and saving the form from it would undo that save.
 * The plant is null when it is no longer in the person's list. While the dialog closes, the hook keeps what it read,
 * so the dialog does not change as it fades out. It does nothing while plantId is null.
 */
export function usePlantReadOnOpening(plantId: number | null, isOpen: boolean) {
  const [openingCount, setOpeningCount] = useState(0);
  const [wasOpen, setWasOpen] = useState(false);
  // Counting the opening while rendering, not in an effect, keeps an opening from first showing the plant read last time.
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) setOpeningCount((count) => count + 1);
  }

  const loadPlant = useCallback(async () => {
    try {
      return await fetchPlant(plantId!);
    } catch (error) {
      console.error("Failed to load the plant:", error);
      throw error;
    }
  }, [plantId]);
  const { data, status, reload } = useAsyncData(loadPlant, {
    isEnabled: plantId != null && openingCount > 0,
    reloadKey: openingCount,
  });

  const retry = useCallback(() => void reload(), [reload]);

  return { plant: data ?? null, loadState: status, retry };
}
