import { useAuth } from "@/context/AuthContext";
import { Navigate, Outlet } from "react-router-dom";
import PageLoading from "@/components/ui/PageLoading";
import { needsPasswordSetup } from "@/utils/passwordSetup";
import { LOGIN_PATH, SET_PASSWORD_PATH } from "@/constants/routes";
import { LanguageProvider } from "@/context/LanguageContext";

export default function AuthGuard() {
  const { session, user, loading } = useAuth();

  if (loading) return <PageLoading />;

  if (!session) {
    return <Navigate to={LOGIN_PATH} replace />;
  }

  if (needsPasswordSetup(user ?? session.user)) {
    return <Navigate to={SET_PASSWORD_PATH} replace />;
  }

  return (
    <LanguageProvider>
      <Outlet />
    </LanguageProvider>
  );
}
