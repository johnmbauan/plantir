import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import SetupWizardDoneStep from "@/components/sensors/SetupWizard/SetupWizardDoneStep";

/** Shows that the sensor is calibrated and where to put it in the pot. */
export default function CalibrationCompleteStep() {
  const { t } = useTranslation();
  return (
    <SetupWizardDoneStep title={t("calibrationWizard.complete.title")}>
      <Text size="sm" c="dimmed" ta="center">
        {t("calibrationWizard.complete.body")}
      </Text>
      <Text size="sm" c="dimmed" ta="center">
        {t("calibrationWizard.complete.placement")}
      </Text>
    </SetupWizardDoneStep>
  );
}
