import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Device } from "@/types";
import { createDevice, updateDevice, type DeviceFormValues } from "@/services/deviceService";
import { notifications } from "@mantine/notifications";
import { getErrorMessage } from "@/utils/error";
import { intervalPresetSelectValue } from "@/utils/time";
import type { PlantAssignmentOption } from "@/components/sensors/PlantAssignmentSelect/plantOptions";
import type { DeviceFormValidationErrors } from "@/pages/sensors/DeviceFormModal/types";
import { DEFAULT_HUMIDITY_CONFIG } from "@/constants/deviceDefaults";
import { defaultFormValues, formValuesFromDevice } from "@/pages/sensors/DeviceFormModal/utils";

interface UseDeviceFormOptions {
  opened: boolean;
  editingDevice: Device | null;
  plantOptions: PlantAssignmentOption[];
  onClose: () => void;
  onSaved: () => void;
  onFinished?: () => void;
  onOpenCalibration?: (device: Device) => void;
}

function serializeFormState(form: DeviceFormValues, intervalPreset: string): string {
  return JSON.stringify({ form, intervalPreset });
}

export function useDeviceForm({
  opened,
  editingDevice,
  plantOptions,
  onClose,
  onSaved,
  onFinished,
  onOpenCalibration,
}: UseDeviceFormOptions) {
  const { t } = useTranslation();
  const [form, setForm] = useState<DeviceFormValues>(defaultFormValues());
  const [intervalPreset, setIntervalPreset] = useState(String(DEFAULT_HUMIDITY_CONFIG.sleepDurationSeconds));
  const [saving, setSaving] = useState(false);
  const [createdDevice, setCreatedDevice] = useState<Device | null>(null);
  const [thresholdTouched, setThresholdTouched] = useState(false);
  const [initialSnapshot, setInitialSnapshot] = useState<string | null>(null);

  const isEditing = editingDevice != null;

  useEffect(() => {
    if (!opened) return;

    setCreatedDevice(null);
    setThresholdTouched(false);
    if (editingDevice) {
      const values = formValuesFromDevice(editingDevice);
      const preset = intervalPresetSelectValue(values.humidityConfig.sleepDurationSeconds);
      setForm(values);
      setIntervalPreset(preset);
      setInitialSnapshot(serializeFormState(values, preset));
    } else {
      const values = defaultFormValues();
      const preset = String(DEFAULT_HUMIDITY_CONFIG.sleepDurationSeconds);
      setForm(values);
      setIntervalPreset(preset);
      setInitialSnapshot(serializeFormState(values, preset));
    }

  }, [opened, editingDevice]);

  const setHumidityField = (
    field: keyof typeof DEFAULT_HUMIDITY_CONFIG,
    value: string | number,
    options?: { markTouched?: boolean },
  ) => {
    if (typeof value !== "number") return;
    const markTouched = options?.markTouched ?? true;
    if (field === "minHumidityThreshold" && markTouched) {
      setThresholdTouched(true);
    }
    setForm((prev) => ({
      ...prev,
      humidityConfig: { ...prev.humidityConfig, [field]: value },
    }));
  };

  const recommendedThreshold = useMemo(() => {
    if (form.plantId == null) return null;
    const selectedPlant = plantOptions.find((option) => String(option.value) === String(form.plantId));
    return selectedPlant?.recommendedThreshold ?? null;
  }, [form.plantId, plantOptions]);

  const handlePlantChange = (plantId: number | null) => {
    setForm((prev) => ({ ...prev, plantId }));
    if (isEditing || thresholdTouched || plantId == null) return;
    const selectedPlant = plantOptions.find((option) => String(option.value) === String(plantId));
    const suggested = selectedPlant?.recommendedThreshold ?? null;
    if (suggested == null) return;
    setHumidityField("minHumidityThreshold", suggested, { markTouched: false });
  };

  const handleCustomIntervalChange = (value: string | number) => {
    const seconds = value === "" || value == null ? Number.NaN : Number(value);
    setForm((prev) => ({
      ...prev,
      humidityConfig: { ...prev.humidityConfig, sleepDurationSeconds: seconds },
    }));
  };

  const validation = useMemo((): DeviceFormValidationErrors => {
    const errors: DeviceFormValidationErrors = {};
    if (!isEditing && !form.serialNumber.trim()) {
      errors.serial = t("deviceForm.serialRequired");
    }
    const threshold = form.humidityConfig.minHumidityThreshold;
    if (threshold < 0 || threshold > 100) {
      errors.threshold = t("deviceForm.thresholdRangeError");
    }
    const interval = form.humidityConfig.sleepDurationSeconds;
    if (!Number.isFinite(interval) || interval < 1) {
      errors.interval = t("deviceForm.intervalMinError");
    }
    return errors;
  }, [form, isEditing, t]);

  const isValid = Object.keys(validation).length === 0;
  const isDirty = initialSnapshot != null && serializeFormState(form, intervalPreset) !== initialSnapshot;
  const helperText = validation.serial ?? validation.threshold ?? validation.interval;

  const handleIntervalPresetChange = (value: string | null) => {
    if (!value) return;
    setIntervalPreset(value);
    if (value !== "custom") {
      setHumidityField("sleepDurationSeconds", Number(value));
    }
  };

  const handleOpenCalibration = useCallback(
    (device: Device) => {
      if (!onOpenCalibration) return;
      onClose();
      onOpenCalibration(device);
    },
    [onClose, onOpenCalibration],
  );

  const handleSave = async () => {
    if (!isValid || !isDirty) return;
    setSaving(true);
    try {
      if (editingDevice) {
        await updateDevice(editingDevice.id, form);
        notifications.show({
          color: "green",
          title: t("common.saved"),
          message: t("deviceForm.updatedMessage"),
        });
        onClose();
        onSaved();
      } else {
        const { id } = await createDevice(form);
        onSaved();
        setInitialSnapshot(serializeFormState(form, intervalPreset));
        setCreatedDevice({
          id,
          serialNumber: form.serialNumber,
          plantId: form.plantId,
          plantName: plantOptions.find((p) => p.value === String(form.plantId))?.label ?? null,
          type: form.type,
          humidityConfig: null,
        });
      }
    } catch (err) {
      console.error(err);
      notifications.show({ color: "red", title: t("common.error"), message: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleCalibrateNow = () => {
    const device = createdDevice ?? editingDevice;
    if (!device) return;
    handleOpenCalibration(device);
  };

  const handleClose = () => {
    const alreadySaved = createdDevice != null;
    if (!alreadySaved && isDirty && !window.confirm(t("common.discardUnsavedChanges"))) {
      return;
    }
    setCreatedDevice(null);
    onClose();
    if (alreadySaved) onFinished?.();
  };

  return {
    form,
    setForm,
    intervalPreset,
    saving,
    createdDevice,
    isEditing,
    recommendedThreshold,
    validation,
    isValid,
    isDirty,
    helperText,
    setHumidityField,
    handlePlantChange,
    handleCustomIntervalChange,
    handleIntervalPresetChange,
    handleSave,
    handleOpenCalibration,
    handleCalibrateNow,
    handleClose,
  };
}
