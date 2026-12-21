import { Stack, Text, Alert, Button } from "@mantine/core";
import { IconDeviceDesktop } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { PlantOption } from "@/components/DeviceFormModal/types";
import PlantAssignmentSelect from "@/components/DeviceFormModal/PlantAssignmentSelect";

interface Props {
  plantOptions: PlantOption[];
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
      <Alert
        icon={<IconDeviceDesktop size={16} />}
        color="green"
        variant="light"
      >
        {t("registrationWizard.prepare.pcRecommendation")}
      </Alert>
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
