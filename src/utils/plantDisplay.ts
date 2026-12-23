import type { EnrichedPlant } from "@/types";
import { getThumbnailOrOriginalUrl, PLANT_IMAGES_BUCKET } from "@/utils/imageVariants";

/** Gets the name to show for a plant's species, or null when the plant has no species. */
export function getSpeciesName(plant: EnrichedPlant): string | null {
  if (!plant.species) return null;
  return plant.species.displayName ?? plant.species.scientificName ?? plant.species.sourceSpeciesId;
}

/**
 * Gets the small picture to show for a plant: the thumbnail of its own photo, or else its
 * species' photo, which has no thumbnail.
 */
export function getPlantThumbnailUrl(plant: EnrichedPlant): string | null {
  if (plant.image_url) return getThumbnailOrOriginalUrl(plant.image_url, PLANT_IMAGES_BUCKET);
  return plant.species?.imageUrl ?? null;
}
