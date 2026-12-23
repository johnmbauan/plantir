import supabase from "@/supabase";
import { evaluateAndToastUnlocks } from "@/services/achievementService";
import { deleteImageWithThumbnail, uploadImageWithThumbnail } from "@/services/imageStorageService";
import { AVATARS_BUCKET } from "@/utils/imageVariants";
import { readSignedInUser } from "@/utils/readSignedInUser";

/** Holds the name and photo a person shows in the app. */
export interface UserProfile {
  nickname: string | null;
  avatarUrl: string | null;
}

/** Holds a profile row as the database stores it. */
interface RawProfile {
  nickname: string | null;
  avatar_url: string | null;
}

/** Reads the signed-in account's profile, or null when it has none yet. */
export async function fetchProfile(): Promise<UserProfile | null> {
  const user = await readSignedInUser();

  const { data, error } = await supabase
    .from("profiles")
    .select("nickname, avatar_url")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw error;
  const profile = data as RawProfile | null;
  return profile ? { nickname: profile.nickname, avatarUrl: profile.avatar_url } : null;
}

/** Saves the signed-in account's name and photo, which can unlock a badge. */
export async function upsertProfile(
  nickname: string | null,
  avatarUrl: string | null,
): Promise<void> {
  const user = await readSignedInUser();

  const { error } = await supabase
    .from("profiles")
    .upsert(
      {
        user_id: user.id,
        nickname,
        avatar_url: avatarUrl,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

  if (error) throw error;
  void evaluateAndToastUnlocks();
}

/** Uploads a profile photo and its thumbnail, and gives the photo's public address. */
export async function uploadAvatar(file: File): Promise<string> {
  return uploadImageWithThumbnail(AVATARS_BUCKET, file);
}

/** Deletes a profile photo and its thumbnail; it does nothing for an empty address. */
export async function deleteAvatar(publicUrl: string | null | undefined): Promise<void> {
  await deleteImageWithThumbnail(AVATARS_BUCKET, publicUrl);
}
