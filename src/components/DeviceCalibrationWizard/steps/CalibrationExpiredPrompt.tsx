import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

/** Says that the sensor stopped listening for calibration readings, so the person can restart from the button below. */
export default function CalibrationExpiredPrompt() {
  const { t } = useTranslation();
  return <Text c="var(--terracotta-800)" fw={500}>{t("calibrationWizard.expired.message")}</Text>;
}
