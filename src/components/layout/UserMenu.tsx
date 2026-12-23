import { useCallback, useEffect } from "react";
import { Menu, UnstyledButton } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import LeafAvatar from "@/components/ui/LeafAvatar";
import { HEADER_AVATAR_HEIGHT, HEADER_AVATAR_WIDTH } from "@/components/ui/LeafAvatar/leafShape";
import supabase from "@/supabase";
import { useAuth } from "@/context/AuthContext";
import { useProfile } from "@/context/ProfileContext";
import { useAsyncData } from "@/hooks/useAsyncData";
import { ONBOARDING_CHANGED_EVENT } from "@/constants/onboarding";
import { LOGIN_PATH, PLANTS_PATH } from "@/constants/routes";
import {
  fetchOnboarding,
  isOnboardingRestoreAvailable,
  restoreOnboarding,
} from "@/services/onboardingService";
import { AVATARS_BUCKET, getThumbnailOrOriginalUrl } from "@/utils/imageVariants";
import { getProfileInitials } from "@/components/ui/LeafAvatar/getProfileInitials";

export default function UserMenu() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { session } = useAuth();
  const email = session?.user.email;
  const { nickname, avatarUrl } = useProfile();
  const avatarThumbUrl = getThumbnailOrOriginalUrl(avatarUrl, AVATARS_BUCKET);
  const userId = session?.user.id;

  const loadIsOnboardingRestoreAvailable = useCallback(async () => {
    if (!userId) return false;
    try {
      return isOnboardingRestoreAvailable(await fetchOnboarding());
    } catch (err) {
      console.error(err);
      return false;
    }
  }, [userId]);
  const onboardingRestore = useAsyncData(loadIsOnboardingRestoreAvailable, {
    isEnabled: Boolean(userId),
    keepsDataWhileLoading: true,
  });
  const showOnboardingItem = onboardingRestore.data ?? false;
  const { reload: reloadOnboardingRestore, setData: setOnboardingRestoreAvailable } = onboardingRestore;

  useEffect(() => {
    const reloadOnChange = () => void reloadOnboardingRestore();
    window.addEventListener(ONBOARDING_CHANGED_EVENT, reloadOnChange);
    return () => window.removeEventListener(ONBOARDING_CHANGED_EVENT, reloadOnChange);
  }, [reloadOnboardingRestore]);

  async function handleRestoreOnboarding() {
    try {
      await restoreOnboarding();
      setOnboardingRestoreAvailable(() => false);
      navigate(PLANTS_PATH);
    } catch (err) {
      console.error(err);
    }
  }

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut();
    if (error) return;
    navigate(LOGIN_PATH, { replace: true });
  }

  const initials = getProfileInitials(nickname, email);

  return (
    <Menu
      trigger="click-hover"
      openDelay={100}
      closeDelay={150}
      position="bottom-end"
      shadow="md"
      width={200}
    >
      <Menu.Target>
        <UnstyledButton
          className="touch-target"
          aria-label={t("userMenu.accountMenuAria")}
          style={{
            width: HEADER_AVATAR_WIDTH,
            height: HEADER_AVATAR_HEIGHT,
            lineHeight: 0,
            border: "none",
            padding: 0,
          }}
        >
          <LeafAvatar size="header" src={avatarThumbUrl} initials={initials} alt={t("userMenu.yourProfileAlt")} />
        </UnstyledButton>
      </Menu.Target>

      <Menu.Dropdown>
        <Menu.Item onClick={() => navigate("/settings")}>{t("userMenu.settings")}</Menu.Item>
        {showOnboardingItem && (
          <Menu.Item onClick={() => void handleRestoreOnboarding()}>
            {t("userMenu.onboarding")}
          </Menu.Item>
        )}
        <Menu.Item onClick={() => void handleSignOut()}>{t("userMenu.signOut")}</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
