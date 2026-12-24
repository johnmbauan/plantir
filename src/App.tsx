import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import AuthGuard from "@/components/layout/AuthGuard";
import PageLoading from "@/components/ui/PageLoading";
import LandingPage from "@/pages/landing/LandingPage";
import OldAddressRedirect from "@/pages/old-address/OldAddressRedirect";
import AdminGuard from "@/admin/AdminGuard";
import { FORGOT_PASSWORD_PATH, LOGIN_PATH, RESET_PASSWORD_PATH, SET_PASSWORD_PATH } from "@/constants/routes";

// Every page but the landing page loads when it is first opened, so that a visitor to the landing
// page does not download the whole app, Admin included.
const Layout = lazy(() => import("@/components/layout/Layout"));
const PlantsPage = lazy(() => import("@/pages/plants/PlantsPage"));
const PlantPage = lazy(() => import("@/pages/plant/PlantPage"));
const SensorsPage = lazy(() => import("@/pages/sensors/SensorsPage"));
const SettingsPage = lazy(() => import("@/pages/settings/SettingsPage"));
const GardenPage = lazy(() => import("@/pages/garden/GardenPage"));
const GardenJournalPage = lazy(() => import("@/pages/garden/GardenJournalPage"));
const LoginPage = lazy(() => import("@/pages/auth/LoginPage"));
const SetPasswordPage = lazy(() => import("@/pages/auth/SetPasswordPage"));
const ForgotPasswordPage = lazy(() => import("@/pages/auth/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("@/pages/auth/ResetPasswordPage"));
const NotFoundPage = lazy(() => import("@/pages/not-found/NotFoundPage"));
const AdminPage = lazy(() => import("@/admin/AdminPage"));

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<PageLoading />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path={LOGIN_PATH} element={<LoginPage />} />
            <Route path={FORGOT_PASSWORD_PATH} element={<ForgotPasswordPage />} />
            <Route path={RESET_PASSWORD_PATH} element={<ResetPasswordPage />} />
            <Route path={SET_PASSWORD_PATH} element={<SetPasswordPage />} />
            <Route path="/dashboard" element={<OldAddressRedirect />} />
            <Route path="/plants-center" element={<OldAddressRedirect />} />
            <Route element={<AuthGuard />}>
              <Route element={<Layout />}>
                <Route path="plants" element={<PlantsPage />} />
                <Route path="plants/:plantId" element={<PlantPage />} />
                {/* A plant is now edited in a dialog on its page, so the old editing address opens that page. */}
                <Route path="plants/:plantId/edit" element={<Navigate to=".." relative="path" replace />} />
                <Route path="sensors" element={<SensorsPage />} />
                <Route path="garden" element={<GardenPage />} />
                <Route path="garden/journal" element={<GardenJournalPage />} />
                <Route path="profile" element={<Navigate to="/settings" replace />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route element={<AdminGuard />}>
                  <Route path="admin" element={<AdminPage />} />
                </Route>
              </Route>
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
