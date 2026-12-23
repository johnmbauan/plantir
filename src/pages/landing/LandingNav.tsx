import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import BrandLogo from "@/components/ui/BrandLogo";
import GuestLanguageToggle from "@/components/ui/GuestLanguageToggle";
import { LOGIN_PATH } from "@/constants/routes";
import styles from "./LandingPage.module.css";

export default function LandingNav() {
  const { t } = useTranslation();

  return (
    <header className={styles.nav}>
      <Link to="/" className={`${styles.logoLink} touch-target`} aria-label={t("nav.homeAria")}>
        <BrandLogo />
      </Link>
      <div className={styles.navActions}>
        <GuestLanguageToggle />
        <Link to={LOGIN_PATH} className={`${styles.navLink} touch-target`}>
          {t("auth.login.signIn")}
        </Link>
      </div>
    </header>
  );
}
