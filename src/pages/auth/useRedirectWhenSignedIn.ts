import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { getSignedInDestination } from "@/utils/passwordSetup";

/**
 * Sends a person who is already signed in away from a page that is only for signing in,
 * to choose a password first or to their plants.
 * The page stays hidden while the session loads and while the person is being sent on.
 */
export function useRedirectWhenSignedIn(): { isPageHidden: boolean } {
  const navigate = useNavigate();
  const { session, user, loading } = useAuth();
  const authUser = user ?? session?.user;

  useEffect(() => {
    if (loading || !session) return;
    navigate(getSignedInDestination(authUser), { replace: true });
  }, [loading, session, authUser, navigate]);

  return { isPageHidden: loading || session != null };
}
