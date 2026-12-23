import { useObjectUrl } from "@/hooks/useObjectUrl";

interface UsePlantPreviewSourceParams {
  existingImageUrl: string | null;
  imageFile: File | null;
  useSpeciesImage: boolean;
  speciesImageUrl?: string | null;
}

export function usePlantPreviewSource({
  existingImageUrl,
  imageFile,
  useSpeciesImage,
  speciesImageUrl,
}: UsePlantPreviewSourceParams) {
  const filePreviewUrl = useObjectUrl(imageFile);

  if (useSpeciesImage && speciesImageUrl) {
    return speciesImageUrl;
  }

  return filePreviewUrl ?? existingImageUrl;
}
