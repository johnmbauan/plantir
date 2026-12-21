import { Drawer, Stack, UnstyledButton } from "@mantine/core";
import { NavLink, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import BrandLogo from "@/components/BrandLogo";
import { DASHBOARD_PATH, GARDEN_PATH } from "@/constants/routes";

const navLinkStyle = ({ isActive }: { isActive: boolean }) => ({
  textDecoration: "none",
  fontWeight: 500,
  fontSize: "0.95rem",
  color: isActive ? "var(--terracotta-900)" : "var(--green-600)",
  borderBottom: isActive ? "2px solid var(--terracotta-500)" : "2px solid transparent",
  paddingBlock: "11px",
  transition: "color 0.2s, border-color 0.2s",
});

interface Props {
  opened: boolean;
  onClose: () => void;
  isAdmin?: boolean;
}

export default function NavDrawer({ opened, onClose, isAdmin }: Props) {
  const { t } = useTranslation();
  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      size="xs"
      closeButtonProps={{ "aria-label": t("common.close") }}
      title={
        <UnstyledButton
          component={Link}
          className="touch-target"
          to={DASHBOARD_PATH}
          onClick={onClose}
          aria-label={t("nav.homeAria")}
          style={{ textDecoration: "none", color: "inherit" }}
        >
          <BrandLogo />
        </UnstyledButton>
      }
      styles={{ header: { background: "var(--terracotta-50)", borderBottom: "1px solid var(--terracotta-100)" } }}
    >
      <Stack gap={4} pt="md">
        <NavLink to={DASHBOARD_PATH} end style={navLinkStyle} onClick={onClose}>
          {t("nav.dashboard")}
        </NavLink>
        <NavLink to="/plants-center" style={navLinkStyle} onClick={onClose}>
          {t("nav.plantsCenter")}
        </NavLink>
        <NavLink to={GARDEN_PATH} style={navLinkStyle} onClick={onClose}>
          {t("nav.garden")}
        </NavLink>
        {isAdmin && (
          <NavLink to="/admin" style={navLinkStyle} onClick={onClose}>
            {t("nav.admin")}
          </NavLink>
        )}
      </Stack>
    </Drawer>
  );
}
