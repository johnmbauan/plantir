import { Group } from "@mantine/core";
import { useTranslation } from "react-i18next";
import FilterChip from "@/components/ui/FilterChip";
import type { PlantStatus } from "@/types";
import { PLANT_STATUS_DISPLAY } from "./plantStatusDisplay";

/** HEALTHY is icon-only by default and expands on hover; attention statuses always show their label. */
const ALWAYS_EXPANDED: PlantStatus[] = ["WATERING_NEEDED", "OFFLINE", "RECHARGE_NEEDED", "NO_SENSOR"];

interface PlantStatusChipsProps {
  statuses: PlantStatus[];
  size?: "xs" | "sm" | "md";
  expanded?: boolean;
}

/** Shows a chip for each of a plant's statuses. */
export function PlantStatusChips({ statuses, expanded = false }: PlantStatusChipsProps) {
  const { t } = useTranslation();
  return (
    <Group gap={4}>
      {statuses.map((s) => {
        const alwaysExpanded = ALWAYS_EXPANDED.includes(s);
        const isIconOnly = !alwaysExpanded && !expanded;
        const { chipVariant, Icon, labelKey } = PLANT_STATUS_DISPLAY[s];
        return (
          <FilterChip
            key={s}
            variant={chipVariant}
            icon={<Icon size={13} />}
            label={t(labelKey)}
            iconOnly={isIconOnly}
            expandLabel={isIconOnly}
          />
        );
      })}
    </Group>
  );
}

export default PlantStatusChips;
