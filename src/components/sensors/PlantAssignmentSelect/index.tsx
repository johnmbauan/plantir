import { Select, type SelectProps } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { PlantAssignmentOption } from "./plantOptions";
import { hasAssignedPlantOptions, toPlantSelectData } from "./plantOptions";
import { renderPlantAssignmentOption } from "./renderPlantAssignmentOption";

type Props = Omit<SelectProps, "data" | "renderOption"> & {
  plantOptions: PlantAssignmentOption[];
};

export default function PlantAssignmentSelect({
  plantOptions,
  description,
  ...selectProps
}: Props) {
  const { t } = useTranslation();
  const assignedByValue = new Map(plantOptions.map((option) => [option.value, option]));

  return (
    <Select
      {...selectProps}
      data={toPlantSelectData(plantOptions)}
      clearButtonProps={{ "aria-label": t("deviceForm.clearPlantAria") }}
      description={
        description ?? (
          hasAssignedPlantOptions(plantOptions)
            ? t("deviceForm.plantsWithDeviceDisabled")
            : undefined
        )
      }
      renderOption={({ option }) =>
        renderPlantAssignmentOption(
          option.label,
          assignedByValue.get(option.value)?.hasDevice ?? false,
          t("deviceForm.deviceAssigned"),
        )
      }
    />
  );
}
