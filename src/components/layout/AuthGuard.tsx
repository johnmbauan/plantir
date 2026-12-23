import { useAuth } from "@/context/AuthContext";
import { Navigate, Outlet } from "react-router-dom";
import PageLoading from "@/components/ui/PageLoading";
import { needsPasswordSetup } from "@/utils/passwordSetup";
import { LanguageProvider } from "@/context/LanguageContext";

export default function AuthGuard() {
  const { session, user, loading } = useAuth();

  if (loading) return <PageLoading />;

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (needsPasswordSetup(user ?? session.user)) {
    return <Navigate to="/set-password" replace />;
  }

  return (
    <LanguageProvider>
      <Outlet />
    </LanguageProvider>
  );
}
