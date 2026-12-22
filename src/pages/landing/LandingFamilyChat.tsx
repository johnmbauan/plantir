import { useTranslation } from "react-i18next";
import styles from "./Landing.module.css";

/** Shows that alerts can go to a family's Telegram group, with a short made-up chat where someone offers to water. */
export default function LandingFamilyChat() {
  const { t } = useTranslation();

  return (
    <section className={styles.chatSection} aria-labelledby="landing-chat-title">
      <div className={styles.chatCopy}>
        <h2 id="landing-chat-title" className={styles.sectionTitle}>{t("landing.chat.title")}</h2>
        <p className={styles.sectionLead}>{t("landing.chat.lead")}</p>
      </div>
      <div className={styles.chat} role="group" aria-label={t("landing.chat.aria")}>
        <p className={styles.chatGroup}>{t("landing.chat.group")}</p>
        <p className={styles.bubble}>
          <span className={`${styles.bubbleName} ${styles.bubbleNamePlantir}`}>Plantir</span>
          {t("landing.chat.alert")}
        </p>
        <p className={styles.bubble}>
          <span className={styles.bubbleName}>{t("landing.chat.awayName")}</span>
          {t("landing.chat.away")}
        </p>
        <p className={`${styles.bubble} ${styles.bubbleOwn}`}>{t("landing.chat.reply")}</p>
      </div>
    </section>
  );
}
