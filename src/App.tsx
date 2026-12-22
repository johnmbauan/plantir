import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import AuthGuard from "@/components/AuthGuard";
import PageLoading from "@/components/PageLoading";
import LandingPage from "@/pages/LandingPage";
import OldAddressRedirect from "@/pages/OldAddressRedirect";
import AdminGuard from "@/admin/AdminGuard";

// Every page but the landing page loads when it is first opened, so that a visitor to the landing
// page does not download the whole app, Admin included.
const Layout = lazy(() => import("@/components/Layout"));
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const PlantPage = lazy(() => import("@/pages/PlantPage"));
const PlantEditPage = lazy(() => import("@/pages/PlantEditPage"));
const SensorsPage = lazy(() => import("@/pages/SensorsPage"));
const SettingsPage = lazy(() => import("@/pages/SettingsPage"));
const ProfilePage = lazy(() => import("@/pages/ProfilePage"));
const GardenPage = lazy(() => import("@/pages/GardenPage"));
const GardenJournalPage = lazy(() => import("@/pages/GardenJournalPage"));
const LoginPage = lazy(() => import("@/pages/LoginPage"));
const SetPasswordPage = lazy(() => import("@/pages/SetPasswordPage"));
const ForgotPasswordPage = lazy(() => import("@/pages/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("@/pages/ResetPasswordPage"));
const NotFoundPage = lazy(() => import("@/pages/NotFoundPage"));
const AdminPage = lazy(() => import("@/admin/AdminPage"));

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<PageLoading />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/set-password" element={<SetPasswordPage />} />
            <Route path="/dashboard" element={<OldAddressRedirect />} />
            <Route path="/plants-center" element={<OldAddressRedirect />} />
            <Route element={<AuthGuard />}>
              <Route element={<Layout />}>
                <Route path="plants" element={<Dashboard />} />
                <Route path="plants/:plantId" element={<PlantPage />} />
                <Route path="plants/:plantId/edit" element={<PlantEditPage />} />
                <Route path="sensors" element={<SensorsPage />} />
                <Route path="garden" element={<GardenPage />} />
                <Route path="garden/journal" element={<GardenJournalPage />} />
                <Route path="profile" element={<ProfilePage />} />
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
