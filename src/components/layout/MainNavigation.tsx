import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getNavigationPlaces } from "@/constants/navigation";
import "./MainNavigation.css";

interface Props {
  isAdmin: boolean;
}

/** Shows the main menu: a row of links in the header, which becomes a bar at the bottom on phones. */
export default function MainNavigation({ isAdmin }: Props) {
  const { t } = useTranslation();

  return (
    <nav className="main-navigation" aria-label={t("nav.mainAria")}>
      {getNavigationPlaces(isAdmin).map((place) => (
        <NavLink key={place.path} to={place.path} className="main-navigation__link">
          <span className="main-navigation__label">{t(place.labelKey)}</span>
        </NavLink>
      ))}
    </nav>
  );
}
