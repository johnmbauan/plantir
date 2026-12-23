import { createContext, useCallback, useContext } from "react";
import { useAuth } from "@/context/AuthContext";
import { useAsyncData } from "@/hooks/useAsyncData";
import { fetchProfile, type UserProfile } from "@/services/profileService";
import { getErrorMessage } from "@/utils/error";

interface ProfileContextValue {
  nickname: string | null;
  avatarUrl: string | null;
  loading: boolean;
  error: string | null;
  setLocalProfile: (profile: UserProfile) => void;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user?.id ?? null;

  const loadProfile = useCallback(async () => (userId ? fetchProfile() : null), [userId]);
  const { data: profile, status, error, setData } = useAsyncData(loadProfile, { isEnabled: Boolean(userId) });

  const setLocalProfile = useCallback((next: UserProfile) => setData(() => next), [setData]);

  return (
    <ProfileContext.Provider
      value={{
        nickname: profile?.nickname ?? null,
        avatarUrl: profile?.avatarUrl ?? null,
        loading: status === "loading",
        error: status === "failed" ? getErrorMessage(error) : null,
        setLocalProfile,
      }}
    >
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile(): ProfileContextValue {
  const value = useContext(ProfileContext);
  if (!value) {
    throw new Error("useProfile must be used within ProfileProvider");
  }
  return value;
}
