import { useTranslation } from "react-i18next";
import { CONTACT_EMAIL, contactMailto } from "@/constants/contact";
import pageStyles from "./LandingPage.module.css";
import styles from "./Landing.module.css";

/** Ends the page with one way to ask for a sensor: an email. */
export default function LandingContact() {
  const { t } = useTranslation();

  return (
    <footer className={styles.contact}>
      <div>
        <h2 className={styles.contactTitle}>{t("landing.contact.title")}</h2>
        <p className={styles.contactLead}>{t("landing.contact.lead", { email: CONTACT_EMAIL })}</p>
      </div>
      <a className={pageStyles.cta} href={contactMailto(t("landing.contact.subject"))}>
        {t("landing.contact.cta")}
      </a>
    </footer>
  );
}
