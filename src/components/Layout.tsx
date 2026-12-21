import { AppShell, Group, UnstyledButton } from "@mantine/core";
import { Suspense, useEffect, useState } from "react";
import { Outlet, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import BrandLogo from "@/components/BrandLogo";
import MainNavigation from "@/components/MainNavigation";
import NotificationBell from "@/components/NotificationBell";
import PageLoading from "@/components/PageLoading";
import UserMenu from "@/components/UserMenu";
import { PLANTS_PATH } from "@/constants/routes";
import { useAuth } from "@/context/AuthContext";
import { ProfileProvider } from "@/context/ProfileContext";
import { WeatherCityProvider } from "@/context/WeatherCityContext";
import "./Layout.css";

export default function Layout() {
  const { t } = useTranslation();
  const [scrolled, setScrolled] = useState(false);
  const { session } = useAuth();
  const isAdmin = session?.user.app_metadata?.role === "admin";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <ProfileProvider>
      <AppShell header={{ height: 56 }} padding="md">
        <AppShell.Header
          withBorder={false}
          className={`app-header${scrolled ? " app-header--scrolled" : ""}`}
        >
          <Group h="100%" justify="space-between" wrap="nowrap">
            <UnstyledButton
              component={Link}
              className="touch-target"
              to={PLANTS_PATH}
              aria-label={t("nav.homeAria")}
              style={{ textDecoration: "none", color: "inherit" }}
            >
              <BrandLogo />
            </UnstyledButton>
            <Group gap="lg" wrap="nowrap">
              <MainNavigation isAdmin={isAdmin} />
              <NotificationBell />
              <UserMenu />
            </Group>
          </Group>
        </AppShell.Header>

        <AppShell.Main className="app-main">
          <WeatherCityProvider>
            <Suspense fallback={<PageLoading isFullScreen={false} />}>
              <Outlet />
            </Suspense>
          </WeatherCityProvider>
        </AppShell.Main>
      </AppShell>
    </ProfileProvider>
  );
}
