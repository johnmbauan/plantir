import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import styles from "./Landing.module.css";

/** The moisture, in percent, below which Plantir tells someone to water a pothos. */
const POTHOS_ALERT_LEVEL = 30;

/** The moisture the drawing starts at, low enough that a message is on its way. */
const STARTING_MOISTURE = 18;

/** The height in the drawing where the inside of the pot ends. */
const POT_FLOOR_Y = 296;

/** How much of the drawing's height one percent of moisture fills. */
const DRAWING_UNITS_PER_PERCENT = 2.04;

/** The colour of dry soil, which has no token because it is only drawn here. */
const DRY_SOIL_COLOUR = "#b08a6a";

/** The colour of wet soil, which has no token because it is only drawn here. */
const WET_SOIL_COLOUR = "#6b4630";

/** Gets the height in the drawing where the wet soil starts, for a moisture level in percent. */
function getWetSoilTop(moisture: number): number {
  return POT_FLOOR_Y - moisture * DRAWING_UNITS_PER_PERCENT;
}

/**
 * Shows a pot cut open, with a slider for how wet its soil is, next to the message that level would send.
 * Below the alert level the message says to water the plant. Above it, Plantir stays quiet.
 */
export default function LandingPotDemo() {
  const { t } = useTranslation();
  const [moisture, setMoisture] = useState(STARTING_MOISTURE);
  const sliderId = useId();
  const isThirsty = moisture < POTHOS_ALERT_LEVEL;
  const wetSoilTop = getWetSoilTop(moisture);
  const alertLineY = getWetSoilTop(POTHOS_ALERT_LEVEL);

  return (
    <section className={styles.potSection} aria-labelledby="landing-pot-title">
      <div className={styles.sectionHeading}>
        <h2 id="landing-pot-title" className={styles.sectionTitle}>{t("landing.pot.title")}</h2>
        <p className={styles.sectionLead}>{t("landing.pot.lead")}</p>
      </div>

      <div className={styles.potRow}>
        <div className={styles.potControls}>
          <svg
            className={styles.potDrawing}
            viewBox="0 -16 340 336"
            role="img"
            aria-label={t("landing.pot.drawing", { level: moisture })}
          >
            <defs>
              <clipPath id="landing-pot-inside"><path d="M62 92h216l-24 196h-168z" /></clipPath>
            </defs>
            <g stroke="var(--green-500)" strokeWidth="3" fill="none" strokeLinecap="round">
              <path d="M150 72c-10-20-30-30-62-34" />
              <path d="M158 72c0-24 4-40 14-56" />
              <path d="M168 72c14-18 40-26 70-26" />
            </g>
            <g fill="var(--green-400)" stroke="var(--green-700)" strokeWidth="1.5">
              <path d="M88 38c-18-14-40-6-40 10c0 14 22 22 40-10z" />
              <path d="M172 16c-4-20 10-34 24-28c14 6 6 28-24 28z" />
              <path d="M238 46c10-22 34-26 42-12c8 14-12 26-42 12z" />
            </g>
            <g fill="var(--green-300)" stroke="var(--green-700)" strokeWidth="1.5">
              <path d="M118 52c-20-4-34 10-28 22c6 12 26 6 28-22z" />
              <path d="M206 58c18-8 34 4 30 16c-4 12-24 10-30-16z" />
            </g>
            <rect x="44" y="70" width="252" height="26" rx="4" fill="var(--terracotta-600)" />
            <path d="M56 96h228l-26 200h-176z" fill="var(--terracotta-500)" />
            <g clipPath="url(#landing-pot-inside)">
              <rect x="40" y="92" width="260" height="210" fill={DRY_SOIL_COLOUR} />
              <rect x="40" y={wetSoilTop} width="260" height={POT_FLOOR_Y + 6 - wetSoilTop} fill={WET_SOIL_COLOUR} />
              <rect x="40" y={wetSoilTop} width="260" height="3" fill="var(--water-400)" />
              <circle cx="96" cy="130" r="2" fill="#7a5a44" />
              <circle cx="240" cy="150" r="2" fill="#7a5a44" />
            </g>
            <line
              x1="62"
              y1={alertLineY}
              x2="278"
              y2={alertLineY}
              stroke="var(--terracotta-50)"
              strokeWidth="2"
              strokeDasharray="6 6"
            />
            <rect x="182" y="40" width="30" height="50" rx="6" fill="var(--green-800)" />
            <rect x="189" y="90" width="16" height="150" fill="var(--green-900)" />
            <path d="M189 240h16l-8 16z" fill="var(--green-900)" />
            <rect x="191" y="100" width="12" height="2" fill="var(--terracotta-50)" />
          </svg>

          <div className={styles.moisture}>
            <div className={styles.moistureHead}>
              <label htmlFor={sliderId} className={styles.moistureLabel}>{t("landing.pot.moisture")}</label>
              <span className={styles.moistureValue} aria-hidden>{moisture}%</span>
            </div>
            <input
              id={sliderId}
              className={styles.moistureSlider}
              type="range"
              min={0}
              max={100}
              value={moisture}
              aria-valuetext={`${moisture}%`}
              onChange={(event) => setMoisture(Number(event.currentTarget.value))}
            />
            <p className={styles.alertNote}>{t("landing.pot.alertNote", { level: POTHOS_ALERT_LEVEL })}</p>
          </div>
        </div>

        <div className={styles.phone}>
          <p className={styles.phoneLabel}>{t("landing.pot.onYourPhone")}</p>
          <div className={`${styles.message}${isThirsty ? "" : ` ${styles.messageQuiet}`}`} data-testid="landing-message">
            {isThirsty && (
              <span className={styles.messageIcon} aria-hidden>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 21c.5-4.5 2.5-8 7-10" />
                  <path d="M9 18c6.218 0 10.5-3.288 11-12v-2h-4.014c-9 0-11.986 4-12 9c0 1 0 3 2 5h3z" />
                </svg>
              </span>
            )}
            <span className={styles.messageText}>
              {isThirsty && <span className={styles.messageSender}>{t("landing.pot.sender")}</span>}
              <span className={styles.messageTitle} aria-live="polite">
                {isThirsty ? t("landing.pot.thirstyTitle") : t("landing.pot.quietTitle")}
              </span>
              <span>
                {isThirsty ? t("landing.pot.thirstyBody", { level: moisture }) : t("landing.pot.quietBody", { level: moisture })}
              </span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
