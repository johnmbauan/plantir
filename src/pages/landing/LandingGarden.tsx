import { useTranslation } from "react-i18next";
import type { GardenElementId } from "@/constants/achievements";
import { getGardenBackdrop } from "@/components/garden/gardenBackdrop";
import { GardenSprite } from "@/components/garden/GardenSprites";
import { useTimeOfDay } from "@/components/garden/useTimeOfDay";
import styles from "./Landing.module.css";

/** Holds a creature to draw in the landing Garden and where it stands, in percent of the painting's width and height. */
interface LandingResident {
  element: GardenElementId;
  left: number;
  top: number;
}

/** Holds the four creatures shown on the landing page, standing on the grass. */
const LANDING_RESIDENTS: LandingResident[] = [
  { element: "sprout", left: 31, top: 61 },
  { element: "magnifier", left: 44, top: 82 },
  { element: "bell_flower", left: 63, top: 64 },
  { element: "ghost_orchid", left: 73, top: 40 },
];

/** Shows the Garden across the page, at the time of day it is now, with a few creatures and what the Garden is. */
export default function LandingGarden() {
  const { t } = useTranslation();
  const timeOfDay = useTimeOfDay();

  return (
    <section className={styles.garden} aria-labelledby="landing-garden-title">
      <div className={styles.gardenPicture}>
        <img className={styles.gardenPainting} src={getGardenBackdrop("garden", timeOfDay)} alt="" />
        {LANDING_RESIDENTS.map((resident) => (
          <span
            key={resident.element}
            className={styles.gardenSprite}
            style={{ left: `${resident.left}%`, top: `${resident.top}%` }}
            aria-hidden
            data-testid="landing-garden-creature"
          >
            <GardenSprite element={resident.element} size={76} />
          </span>
        ))}
      </div>
      <div className={styles.gardenCard}>
        <h2 id="landing-garden-title" className={styles.gardenTitle}>{t("landing.garden.title")}</h2>
        <p className={styles.gardenLead}>{t("landing.garden.lead")}</p>
      </div>
    </section>
  );
}
