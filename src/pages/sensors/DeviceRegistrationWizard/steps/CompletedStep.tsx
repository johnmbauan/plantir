import { Text, Code } from "@mantine/core";
import { useTranslation } from "react-i18next";
import SetupWizardDoneStep from "@/components/sensors/SetupWizard/SetupWizardDoneStep";

interface Props {
  registeredSerial: string | null;
}

/** Shows that the sensor is added, with its serial number when it is known. */
export default function CompletedStep({ registeredSerial }: Props) {
  const { t } = useTranslation();
  return (
    <SetupWizardDoneStep title={t("registrationWizard.completed.title")}>
      {registeredSerial && (
        <Text size="sm" c="dimmed">
          {t("registrationWizard.completed.serialNumberLabel")} <Code>{registeredSerial}</Code>
        </Text>
      )}
      <Text size="sm" c="dimmed" ta="center">
        {t("registrationWizard.completed.body")}
      </Text>
    </SetupWizardDoneStep>
  );
}
