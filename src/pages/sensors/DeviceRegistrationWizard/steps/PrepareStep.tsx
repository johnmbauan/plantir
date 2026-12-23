import { Stack, Text, Button } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { PlantAssignmentOption } from "@/components/sensors/PlantAssignmentSelect/plantOptions";
import PlantAssignmentSelect from "@/components/sensors/PlantAssignmentSelect";

interface Props {
  plantOptions: PlantAssignmentOption[];
  plantId: string | null;
  onPlantChange: (value: string | null) => void;
  /** Leaves the guided setup to enter a serial number by hand. Without it, the step offers no such way. */
  onUseSerialNumber?: () => void;
}

export default function PrepareStep({ plantOptions, plantId, onPlantChange, onUseSerialNumber }: Props) {
  const { t } = useTranslation();
  return (
    <Stack gap="sm" mt="md">
      <Text className="card-title">{t("registrationWizard.prepare.title")}</Text>
      <Text size="sm">
        {t("registrationWizard.prepare.intro")}
      </Text>
      <PlantAssignmentSelect
        label={t("registrationWizard.prepare.assignPlant")}
        placeholder={t("registrationWizard.prepare.assignPlantPlaceholder")}
        plantOptions={plantOptions}
        value={plantId}
        onChange={onPlantChange}
        clearable
      />
      {onUseSerialNumber && (
        <Button variant="subtle" size="compact-sm" onClick={onUseSerialNumber} style={{ alignSelf: "flex-start" }}>
          {t("registrationWizard.prepare.haveSerialNumber")}
        </Button>
      )}
    </Stack>
  );
}
