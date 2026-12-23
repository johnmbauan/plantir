import type { ComponentType } from "react";
import { IconCpuOff } from "@tabler/icons-react";
import IconLeaf from "@/components/ui/icons/IconLeaf";
import IconDrop from "@/components/ui/icons/IconDrop";
import IconOffline from "@/components/ui/icons/IconOffline";
import IconBattery from "@/components/ui/icons/IconBattery";
import type { PlantStatus } from "@/types";

/** Holds how the app shows a plant status: its chip colour, its icon and the words for it. */
export interface PlantStatusDisplay {
  chipVariant: "healthy" | "watering" | "offline" | "recharge";
  Icon: ComponentType<{ size?: number }>;
  /** Names the status of one plant, such as "Needs water". */
  labelKey: string;
  /** Names the plants that have the status, after their count in the filter, such as "need watering". */
  filterLabelKey: string;
}

/** Says how each plant status is shown, in the status chips and in the filter above the plant list. */
export const PLANT_STATUS_DISPLAY: Record<PlantStatus, PlantStatusDisplay> = {
  HEALTHY: { chipVariant: "healthy", Icon: IconLeaf, labelKey: "plantStatus.healthy", filterLabelKey: "plantFilter.healthy" },
  WATERING_NEEDED: { chipVariant: "watering", Icon: IconDrop, labelKey: "plantStatus.needsWater", filterLabelKey: "plantFilter.needWatering" },
  OFFLINE: { chipVariant: "offline", Icon: IconOffline, labelKey: "plantStatus.offline", filterLabelKey: "plantFilter.offline" },
  RECHARGE_NEEDED: { chipVariant: "recharge", Icon: IconBattery, labelKey: "plantStatus.needsRecharge", filterLabelKey: "plantFilter.needRecharge" },
  NO_SENSOR: { chipVariant: "offline", Icon: IconCpuOff, labelKey: "plantStatus.noSensor", filterLabelKey: "plantFilter.noSensor" },
};
