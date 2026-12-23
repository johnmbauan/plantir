import { useCallback, useEffect, useRef, useState } from "react";
import { Button, FileButton, Group, Stack, Text, TextInput } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import LeafAvatar from "@/components/ui/LeafAvatar";
import ProfilePhotoModal from "./ProfilePhotoModal";
import { useAuth } from "@/context/AuthContext";
import { useProfile } from "@/context/ProfileContext";
import { useProfileAvatarPreview } from "./useProfileAvatarPreview";
import { deleteAvatar, uploadAvatar, upsertProfile } from "@/services/profileService";
import { getProfileInitials } from "@/components/ui/LeafAvatar/getProfileInitials";
import SaveStatus from "./SaveStatus";
import SettingsSection from "./SettingsSection";
import { useSaveStatus } from "./useSaveStatus";

/** The most characters a nickname may have. */
const NICKNAME_MAX_LENGTH = 50;

/** How long typing must pause before the nickname saves. */
const NICKNAME_SAVE_DELAY_MS = 800;

/**
 * Shows the "You" part of Settings: the photo, saved as soon as it is picked or removed; the
 * nickname, saved while typing; and the email, which only the account administrator can change.
 */
export default function ProfileSettings() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const email = session?.user.email ?? "";
  const { nickname: savedNickname, avatarUrl: savedAvatarUrl, loading, error: profileError, setLocalProfile } = useProfile();

  // Null until the person types, so the field shows the saved nickname once it has loaded.
  const [typedNickname, setTypedNickname] = useState<string | null>(null);
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null);
  const [isPhotoSaving, setIsPhotoSaving] = useState(false);
  const [isPhotoOpen, setIsPhotoOpen] = useState(false);
  const resetFileRef = useRef<() => void>(null);
  const { saveState: nicknameSaveState, runSave: runNicknameSave } = useSaveStatus();
  const { leafSrc, expandSrc } = useProfileAvatarPreview(pendingPhoto, savedAvatarUrl);

  useEffect(() => {
    if (!profileError) return;
    notifications.show({ color: "red", title: t("common.error"), message: profileError });
  }, [profileError, t]);

  // Saves read the latest saved values, so a nickname save never puts back a photo just replaced.
  const savedProfileRef = useRef({ nickname: savedNickname, avatarUrl: savedAvatarUrl });
  useEffect(() => {
    savedProfileRef.current = { nickname: savedNickname, avatarUrl: savedAvatarUrl };
  }, [savedNickname, savedAvatarUrl]);

  const nickname = typedNickname ?? savedNickname ?? "";
  const trimmedNickname = nickname.trim() || null;
  const isNicknameChanged = typedNickname !== null && trimmedNickname !== (savedNickname ?? null);

  const saveNickname = useCallback(async (nextNickname: string | null) => {
    const { avatarUrl } = savedProfileRef.current;
    await upsertProfile(nextNickname, avatarUrl);
    setLocalProfile({ nickname: nextNickname, avatar_url: avatarUrl });
  }, [setLocalProfile]);

  useEffect(() => {
    if (!isNicknameChanged) return;
    const timer = window.setTimeout(() => {
      void runNicknameSave(() => saveNickname(trimmedNickname));
    }, NICKNAME_SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [trimmedNickname, isNicknameChanged, runNicknameSave, saveNickname]);

  async function savePhoto(nextAvatarUrl: string | null) {
    const { nickname: currentNickname, avatarUrl: previousAvatarUrl } = savedProfileRef.current;
    await upsertProfile(currentNickname, nextAvatarUrl);
    setLocalProfile({ nickname: currentNickname, avatar_url: nextAvatarUrl });
    if (previousAvatarUrl && previousAvatarUrl !== nextAvatarUrl) void deleteAvatar(previousAvatarUrl);
  }

  async function handlePhotoPicked(file: File | null) {
    if (!file) return;
    setPendingPhoto(file);
    setIsPhotoSaving(true);
    try {
      await savePhoto(await uploadAvatar(file));
    } catch (err) {
      console.error("Failed to save the profile photo:", err);
      notifications.show({ color: "red", title: t("common.error"), message: t("settings.you.photoFailed") });
    } finally {
      setPendingPhoto(null);
      setIsPhotoSaving(false);
      resetFileRef.current?.();
    }
  }

  async function handleRemovePhoto() {
    setIsPhotoSaving(true);
    try {
      await savePhoto(null);
    } catch (err) {
      console.error("Failed to remove the profile photo:", err);
      notifications.show({ color: "red", title: t("common.error"), message: t("settings.you.photoFailed") });
    } finally {
      setIsPhotoSaving(false);
    }
  }

  return (
    <SettingsSection title={t("settings.you.title")} description={t("settings.you.description")}>
      <Group gap="lg" align="center">
        <LeafAvatar
          src={leafSrc}
          initials={getProfileInitials(nickname, email)}
          alt={t("profile.avatar.alt")}
          onClick={expandSrc ? () => setIsPhotoOpen(true) : undefined}
          clickAriaLabel={t("profile.avatar.viewAria")}
        />
        <Stack gap={6} align="flex-start">
          <FileButton
            resetRef={resetFileRef}
            onChange={(file) => void handlePhotoPicked(file)}
            accept="image/*"
            disabled={loading || isPhotoSaving}
            inputProps={{ "aria-label": t("profile.avatar.fileAria") }}
          >
            {(props) => (
              <Button {...props} variant="default" loading={isPhotoSaving}>
                {savedAvatarUrl ? t("settings.you.changePhoto") : t("settings.you.addPhoto")}
              </Button>
            )}
          </FileButton>
          {savedAvatarUrl && (
            <Button variant="subtle" color="var(--terracotta-800)" size="compact-sm" onClick={() => void handleRemovePhoto()} disabled={isPhotoSaving}>
              {t("settings.you.removePhoto")}
            </Button>
          )}
        </Stack>
      </Group>

      <div>
        <Group gap="md" align="flex-end" wrap="nowrap">
          <TextInput
            label={t("settings.you.nickname")}
            placeholder={t("settings.you.nicknamePlaceholder")}
            value={nickname}
            onChange={(event) => setTypedNickname(event.currentTarget.value.slice(0, NICKNAME_MAX_LENGTH))}
            disabled={loading}
            maxLength={NICKNAME_MAX_LENGTH}
            className="settings-nickname"
          />
          <SaveStatus saveState={nicknameSaveState} />
        </Group>
      </div>

      <div>
        <Text fw={700}>{t("settings.you.email")}</Text>
        <Text>{email}</Text>
        <Text size="sm" c="dimmed">{t("settings.you.emailManaged")}</Text>
      </div>

      <ProfilePhotoModal opened={isPhotoOpen} onClose={() => setIsPhotoOpen(false)} src={expandSrc} />
    </SettingsSection>
  );
}
