import supabase from "@/supabase";
import {
  pairedThumbPath,
  prepareImageVariants,
  storageObjectPathFromPublicUrl,
} from "@/utils/imageVariants";
import { readSessionUser, readSignedInUser } from "@/utils/readSignedInUser";

/**
 * Uploads a photo in two sizes, the full image and its thumbnail, under the signed-in account's
 * folder of the bucket, and gives the full image's public address. When the thumbnail fails, it
 * removes the full image again so no half pair is left.
 */
export async function uploadImageWithThumbnail(bucketName: string, file: File): Promise<string> {
  const user = await readSignedInUser();
  const id = crypto.randomUUID();
  const fullPath = `${user.id}/${id}.jpg`;
  const thumbPath = `${user.id}/${id}_thumb.jpg`;
  const { full, thumb } = await prepareImageVariants(file, id);

  const bucket = supabase.storage.from(bucketName);
  const { error: fullError } = await bucket.upload(fullPath, full, {
    upsert: false,
    contentType: "image/jpeg",
  });
  if (fullError) throw fullError;

  const { error: thumbError } = await bucket.upload(thumbPath, thumb, {
    upsert: false,
    contentType: "image/jpeg",
  });
  if (thumbError) {
    await bucket.remove([fullPath]);
    throw thumbError;
  }

  const { data } = bucket.getPublicUrl(fullPath);
  return data.publicUrl;
}

/**
 * Deletes a photo and its thumbnail from the bucket, given the full image's public address. It does
 * nothing for an empty address, an address outside the bucket or when no one is signed in.
 */
export async function deleteImageWithThumbnail(
  bucketName: string,
  publicUrl: string | null | undefined,
): Promise<void> {
  if (!publicUrl) return;

  const user = await readSessionUser();
  if (!user) return;

  const path = storageObjectPathFromPublicUrl(publicUrl, bucketName);
  if (!path) return;

  const paths = [path];
  const thumb = pairedThumbPath(path);
  if (thumb && thumb !== path) paths.push(thumb);

  await supabase.storage.from(bucketName).remove(paths);
}
