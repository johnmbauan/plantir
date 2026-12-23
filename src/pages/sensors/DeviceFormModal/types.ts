import type { Device } from "@/types";
import type { PlantAssignmentOption } from "@/components/sensors/PlantAssignmentSelect/plantOptions";

export interface DeviceFormModalProps {
  opened: boolean;
  onClose: () => void;
  editingDevice: Device | null;
  plantOptions: PlantAssignmentOption[];
  onSaved: () => void;
  onFinished?: () => void;
  onOpenCalibration?: (device: Device) => void;
}

export interface DeviceFormValidationErrors {
  serial?: string;
  threshold?: string;
  interval?: string;
}
