import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import AuthGuard from "@/components/AuthGuard";
import Layout from "@/components/Layout";
import LandingPage from "@/pages/LandingPage";
import Dashboard from "@/pages/Dashboard";
import PlantPage from "@/pages/PlantPage";
import PlantEditPage from "@/pages/PlantEditPage";
import SensorsPage from "@/pages/SensorsPage";
import OldAddressRedirect from "@/pages/OldAddressRedirect";
import SettingsPage from "@/pages/SettingsPage";
import ProfilePage from "@/pages/ProfilePage";
import GardenPage from "@/pages/GardenPage";
import LoginPage from "@/pages/LoginPage";
import SetPasswordPage from "@/pages/SetPasswordPage";
import ForgotPasswordPage from "@/pages/ForgotPasswordPage";
import ResetPasswordPage from "@/pages/ResetPasswordPage";
import NotFoundPage from "@/pages/NotFoundPage";
import AdminGuard from "@/admin/AdminGuard";
import AdminPage from "@/admin/AdminPage";

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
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
              <Route path="profile" element={<ProfilePage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route element={<AdminGuard />}>
                <Route path="admin" element={<AdminPage />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
