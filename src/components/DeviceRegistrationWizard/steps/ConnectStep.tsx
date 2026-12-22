import type { ReactNode } from "react";
import { Button, Code, Collapse, CopyButton, Group, Loader, Text, UnstyledButton } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconCheck, IconChevronDown, IconCopy } from "@tabler/icons-react";
import { Trans, useTranslation } from "react-i18next";
import wifiPortalHome from "@/assets/wifi-portal-home.png";
import wifiPortalConfigure from "@/assets/wifi-portal-configure.png";
import type { PairingBundle } from "@/types";
import "./ConnectStep.css";

/** Holds the setup code, whether it is being made, and how to ask for a new one. */
interface Props {
  pairing: PairingBundle | null;
  loading: boolean;
  onGenerate: () => void;
}

/** Holds one instruction: the text's translation key and a drawing of what to do. */
interface Instruction {
  textKey: string;
  drawing: ReactNode;
}

/** Holds the four things to do with the sensor before pasting the code, in order, each with a drawing. */
const INSTRUCTIONS: Instruction[] = [
  {
    textKey: "registrationWizard.connect.twistCap",
    drawing: (
      <>
        <path d="M26 24c12-10 32-10 44 0" fill="none" stroke="var(--terracotta-600)" strokeWidth="3" strokeLinecap="round" />
        <path d="M26 24l-2-9m2 9l9-2" fill="none" stroke="var(--terracotta-600)" strokeWidth="3" strokeLinecap="round" />
        <rect x="30" y="30" width="36" height="16" rx="5" fill="var(--green-700)" />
        <rect x="30" y="47" width="36" height="24" rx="3" fill="var(--green-800)" />
        <rect x="42" y="71" width="12" height="18" fill="var(--green-900)" />
      </>
    ),
  },
  {
    textKey: "registrationWizard.connect.pressRestart",
    drawing: (
      <>
        <rect x="22" y="10" width="36" height="14" rx="5" fill="var(--green-700)" transform="rotate(-14 40 17)" />
        <rect x="30" y="44" width="36" height="28" rx="3" fill="var(--green-800)" />
        <rect x="34" y="40" width="28" height="6" rx="2" fill="var(--stone-800)" />
        <circle cx="48" cy="40" r="5" fill="var(--terracotta-500)" />
        <path d="M48 24v8m-4-4l4 4 4-4" fill="none" stroke="var(--terracotta-600)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="42" y="72" width="12" height="18" fill="var(--green-900)" />
      </>
    ),
  },
  {
    textKey: "registrationWizard.connect.waitForFlashes",
    drawing: (
      <>
        <rect x="30" y="44" width="36" height="28" rx="3" fill="var(--green-800)" />
        <rect x="34" y="40" width="28" height="6" rx="2" fill="var(--stone-800)" />
        <circle cx="56" cy="42" r="3" fill="var(--green-300)" />
        <circle cx="30" cy="22" r="6" fill="var(--green-400)" />
        <circle cx="48" cy="18" r="6" fill="var(--green-400)" />
        <circle cx="66" cy="22" r="6" fill="var(--green-400)" />
        <path d="M30 10V7m18-1V3m18 7V7" stroke="var(--green-400)" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="42" y="72" width="12" height="18" fill="var(--green-900)" />
      </>
    ),
  },
  {
    textKey: "registrationWizard.connect.joinWifi",
    drawing: (
      <>
        <rect x="30" y="14" width="36" height="68" rx="7" fill="var(--surface)" stroke="var(--ink-quiet)" strokeWidth="2.5" />
        <path d="M38 46a14 14 0 0 1 20 0" fill="none" stroke="var(--green-700)" strokeWidth="3" strokeLinecap="round" />
        <path d="M42 51a8 8 0 0 1 12 0" fill="none" stroke="var(--green-700)" strokeWidth="3" strokeLinecap="round" />
        <circle cx="48" cy="56" r="2.5" fill="var(--green-700)" />
      </>
    ),
  },
];

/** Gets the time a setup code stops working, as hours and minutes in the reader's own format. */
function getExpiryTime(expiresAt: string): string {
  return new Date(expiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/**
 * Shows everything needed to connect the sensor on one screen: what to do with the sensor, each with a drawing,
 * then the setup code to paste into the sensor's page. A phone on the sensor's Wi-Fi may have no internet,
 * so nothing here needs another page, and the pictures of the sensor's page load before the phone switches.
 */
export default function ConnectStep({ pairing, loading, onGenerate }: Props) {
  const { t } = useTranslation();
  const [isPortalShown, portalPictures] = useDisclosure(false);
  const bold = { bold: <strong /> };

  return (
    <div className="connect-step">
      <p className="connect-step__note">{t("registrationWizard.connect.offlineNote")}</p>

      <ol className="connect-step__instructions">
        {INSTRUCTIONS.map((instruction) => (
          <li key={instruction.textKey} className="connect-step__instruction">
            <svg className="connect-step__drawing" viewBox="0 0 96 96" aria-hidden>{instruction.drawing}</svg>
            <Text>
              <Trans i18nKey={instruction.textKey} components={bold} />
            </Text>
          </li>
        ))}
      </ol>

      <div className="connect-step__code">
        <Text>
          <Trans i18nKey="registrationWizard.connect.pasteCode" components={bold} />
        </Text>

        <UnstyledButton className="connect-step__portal-toggle" onClick={portalPictures.toggle} aria-expanded={isPortalShown}>
          {t("registrationWizard.connect.showPortal")}
          <IconChevronDown size={16} aria-hidden className="connect-step__portal-chevron" data-open={isPortalShown || undefined} />
        </UnstyledButton>
        <Collapse in={isPortalShown}>
          <div className="connect-step__portal">
            <img src={wifiPortalHome} alt={t("registrationWizard.connect.portalHomeAlt")} />
            <img src={wifiPortalConfigure} alt={t("registrationWizard.connect.portalConfigureAlt")} />
          </div>
        </Collapse>

        {loading ? (
          <Group gap="sm">
            <Loader size="sm" />
            <Text size="sm" c="dimmed">{t("registrationWizard.connect.generating")}</Text>
          </Group>
        ) : pairing ? (
          <>
            <Code block className="connect-step__bundle">{pairing.bundle}</Code>
            <Group gap="sm">
              <CopyButton value={pairing.bundle}>
                {({ copied, copy }) => (
                  <Button
                    leftSection={copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
                    variant="light"
                    onClick={copy}
                  >
                    {copied ? t("registrationWizard.connect.copied") : t("registrationWizard.connect.copy")}
                  </Button>
                )}
              </CopyButton>
              <Text size="sm" c="dimmed">
                {t("registrationWizard.connect.worksUntil", { time: getExpiryTime(pairing.expiresAt) })}
              </Text>
            </Group>
          </>
        ) : (
          <Button variant="light" onClick={onGenerate}>{t("registrationWizard.connect.generate")}</Button>
        )}
      </div>
    </div>
  );
}
