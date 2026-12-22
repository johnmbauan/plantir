import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import styles from "./Landing.module.css";

/** Names the three setup steps. */
type SetupStep = "phone" | "soil" | "message";

/** Holds the setup steps in the order they happen. */
const SETUP_STEPS: SetupStep[] = ["phone", "soil", "message"];

/** Draws a phone outline, with whatever the screen shows drawn inside it. */
function PhoneOutline({ children }: { children?: ReactNode }) {
  return (
    <>
      <rect x="88" y="22" width="64" height="136" rx="10" fill="var(--terracotta-900)" stroke="var(--terracotta-50)" strokeWidth="2.5" />
      <rect x="110" y="30" width="20" height="3" rx="1.5" fill="var(--terracotta-200)" />
      {children}
    </>
  );
}

/** Holds a drawing for each setup step, in the order the steps happen. */
const SETUP_DRAWINGS: Record<SetupStep, ReactNode> = {
  phone: (
    <PhoneOutline>
      <g fill="none" stroke="var(--terracotta-200)" strokeWidth="3" strokeLinecap="round">
        <path d="M106 70a20 20 0 0 1 28 0" />
        <path d="M112 77a11 11 0 0 1 16 0" />
      </g>
      <circle cx="120" cy="84" r="3" fill="var(--terracotta-200)" />
      <g fill="var(--surface)">
        <rect x="98" y="100" width="9" height="12" rx="2" />
        <rect x="110" y="100" width="9" height="12" rx="2" />
        <rect x="122" y="100" width="9" height="12" rx="2" />
        <rect x="134" y="100" width="9" height="12" rx="2" />
      </g>
      <rect x="98" y="128" width="44" height="12" rx="6" fill="var(--green-400)" />
    </PhoneOutline>
  ),
  soil: (
    <>
      <path d="M92 82c-8-16 2-30 18-28c-2 14-8 22-18 28z" fill="var(--green-400)" />
      <path d="M110 82c2-18 16-26 30-20c-8 12-16 18-30 20z" fill="var(--green-300)" />
      <rect x="64" y="82" width="112" height="14" rx="3" fill="var(--terracotta-600)" />
      <path d="M70 96h100l-12 64H82z" fill="var(--terracotta-500)" />
      <rect x="132" y="58" width="10" height="56" fill="var(--green-900)" />
      <path d="M132 114h10l-5 9z" fill="var(--green-900)" />
      <rect x="128" y="30" width="18" height="30" rx="4" fill="var(--green-800)" />
      <rect x="133" y="80" width="8" height="2" fill="var(--terracotta-50)" />
      <path d="M162 26v26m-7-7l7 7 7-7" fill="none" stroke="var(--terracotta-50)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  message: (
    <>
      <g fill="none" stroke="var(--terracotta-200)" strokeWidth="2.5" strokeLinecap="round">
        <path d="M76 60c-6 8-6 18 0 26" />
        <path d="M66 54c-10 12-10 30 0 42" />
        <path d="M164 60c6 8 6 18 0 26" />
        <path d="M174 54c10 12 10 30 0 42" />
      </g>
      <PhoneOutline>
        <rect x="94" y="56" width="52" height="30" rx="6" fill="var(--surface)" />
        <circle cx="104" cy="67" r="5" fill="var(--green-400)" />
        <rect x="112" y="62" width="28" height="3" rx="1.5" fill="var(--ink-quiet)" />
        <rect x="112" y="70" width="20" height="3" rx="1.5" fill="var(--stone-300)" />
      </PhoneOutline>
    </>
  ),
};

/** Shows the three setup steps, each with a drawing of what you do. */
export default function LandingSetup() {
  const { t } = useTranslation();

  return (
    <section className={styles.setupSection} aria-labelledby="landing-setup-title">
      <h2 id="landing-setup-title" className={styles.sectionTitle}>{t("landing.setup.title")}</h2>
      <ol className={styles.setupSteps}>
        {SETUP_STEPS.map((step, index) => (
          <li key={step} className={styles.setupStep}>
            <svg className={styles.setupDrawing} viewBox="0 0 240 180" aria-hidden data-testid={`landing-setup-drawing-${step}`}>
              {SETUP_DRAWINGS[step]}
            </svg>
            <p className={styles.setupText}>
              <span className={styles.setupStepTitle}>{index + 1}. {t(`landing.setup.steps.${step}.title`)}</span>{" "}
              <span className={styles.setupStepBody}>{t(`landing.setup.steps.${step}.body`)}</span>
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
