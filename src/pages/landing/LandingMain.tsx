import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { CONTACT_EMAIL, contactMailto } from "@/constants/contact";
import LandingContact from "./LandingContact";
import LandingDevicePhoto from "./LandingDevicePhoto";
import LandingFamilyChat from "./LandingFamilyChat";
import LandingNav from "./LandingNav";
import LandingPotDemo from "./LandingPotDemo";
import LandingSetup from "./LandingSetup";
import pageStyles from "./LandingPage.module.css";
import styles from "./Landing.module.css";

/** Loads the Garden section on its own, because the creature drawings would make the first page much larger. */
const LandingGarden = lazy(() => import("./LandingGarden"));

/** Draws the sensor's probe running down through the soil part of the page. */
function SoilProbe() {
  return (
    <div className={styles.probe} aria-hidden>
      <div className={styles.probeCap} />
      <div className={styles.probeShaft} />
      <div className={styles.probeMark} />
      <svg className={styles.probeTip} viewBox="0 0 18 22"><path d="M0 0h18l-9 22z" /></svg>
    </div>
  );
}

/**
 * Shows the landing page as one cut-away: the promise and a photo above the soil line, then, in the soil,
 * the pot to try, the family chat and the setup, then the Garden and a way to ask for a sensor.
 */
export default function LandingMain() {
  const { t } = useTranslation();
  const href = contactMailto(t("landing.contact.subject"));

  return (
    <main className={styles.main}>
      <LandingNav />
      <section className={styles.hero} aria-labelledby="landing-hero-title">
        <div className={styles.heroCopy}>
          <h1 id="landing-hero-title" className={styles.headline}>{t("landing.hero.title")}</h1>
          <p className={styles.subtitle}>{t("landing.hero.subtitle")}</p>
          <div className={styles.heroActions}>
            <a className={pageStyles.cta} href={href}>{t("landing.contact.cta")}</a>
            <span className={styles.byEmail}>{t("landing.hero.byEmail", { email: CONTACT_EMAIL })}</span>
          </div>
        </div>
        <LandingDevicePhoto />
      </section>

      <div className={styles.soil}>
        <SoilProbe />
        <div className={styles.soilInner}>
          <LandingPotDemo />
          <LandingFamilyChat />
          <LandingSetup />
        </div>
      </div>

      <Suspense fallback={<div className={styles.gardenPicture} />}>
        <LandingGarden />
      </Suspense>

      <LandingContact />
    </main>
  );
}
