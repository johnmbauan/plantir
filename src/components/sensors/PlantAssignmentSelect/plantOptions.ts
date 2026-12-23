import type { PlantOverview } from "@/types";

/** Holds one plant a sensor can be assigned to, with its suggested threshold and whether another sensor has it. */
export interface PlantAssignmentOption {
  value: string;
  label: string;
  recommendedThreshold?: number | null;
  hasDevice?: boolean;
}

export function buildPlantAssignmentOptions(
  plants: PlantOverview[],
  editingDeviceId: number | null = null,
): PlantAssignmentOption[] {
  return plants.map((plant) => ({
    value: String(plant.id),
    label: plant.name,
    recommendedThreshold: plant.species?.minSoilMoisture ?? null,
    hasDevice: plant.deviceId != null && plant.deviceId !== editingDeviceId,
  }));
}

export function toPlantSelectData(options: PlantAssignmentOption[]) {
  return options.map((option) => ({
    value: option.value,
    label: option.label,
    disabled: option.hasDevice ?? false,
  }));
}

export function hasAssignedPlantOptions(options: PlantAssignmentOption[]): boolean {
  return options.some((option) => option.hasDevice);
}
