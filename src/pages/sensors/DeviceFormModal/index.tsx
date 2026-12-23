import { Modal, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useDeviceForm } from "./hooks/useDeviceForm";
import type { DeviceFormModalProps } from "./types";
import AddManualIntro from "./sections/AddManualIntro";
import AssignmentSection from "./sections/AssignmentSection";
import CalibrationSection from "./sections/CalibrationSection";
import CreatedDeviceSuccess from "./sections/CreatedDeviceSuccess";
import { FormActionsFooter } from "@/components/ui/FormActionsFooter";
import ReportingSection from "./sections/ReportingSection";
import WateringAlertsSection from "./sections/WateringAlertsSection";

export default function DeviceFormModal({
  opened,
  onClose,
  editingDevice,
  plantOptions,
  onSaved,
  onFinished,
  onOpenCalibration,
}: DeviceFormModalProps) {
  const { t } = useTranslation();
  const {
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
  } = useDeviceForm({
    opened,
    editingDevice,
    plantOptions,
    onClose,
    onSaved,
    onFinished,
    onOpenCalibration,
  });

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      closeButtonProps={{ "aria-label": t("common.close") }}
      title={
        createdDevice ? (
          t("deviceForm.createdTitle")
        ) : isEditing ? (
          <Stack gap={2}>
            <Text inherit>{t("deviceForm.editTitle")}</Text>
            <Text size="sm" ff="text" c="dimmed">
              {editingDevice!.serialNumber}
            </Text>
          </Stack>
        ) : (
          t("deviceForm.addTitle")
        )
      }
      size="lg"
      styles={{ body: { paddingBottom: 0 } }}
    >
      <Stack gap="md">
        {!isEditing && !createdDevice && <AddManualIntro />}

        {createdDevice && (
          <CreatedDeviceSuccess
            showCalibrate={!!onOpenCalibration}
            onCalibrate={handleCalibrateNow}
            onDone={handleClose}
          />
        )}

        {!createdDevice && (
          <>
            <AssignmentSection
              isEditing={isEditing}
              form={form}
              plantOptions={plantOptions}
              validation={validation}
              onSerialChange={(serialNumber) => setForm((prev) => ({ ...prev, serialNumber }))}
              onPlantChange={handlePlantChange}
            />

            <WateringAlertsSection
              threshold={form.humidityConfig.minHumidityThreshold}
              recommendedThreshold={recommendedThreshold}
              validation={validation}
              onThresholdChange={(value) => setHumidityField("minHumidityThreshold", value)}
            />

            <ReportingSection
              intervalPreset={intervalPreset}
              intervalSeconds={form.humidityConfig.sleepDurationSeconds}
              validation={validation}
              onPresetChange={handleIntervalPresetChange}
              onCustomIntervalChange={handleCustomIntervalChange}
            />

            {isEditing && editingDevice && (
              <CalibrationSection
                calibration={form.humidityConfig}
                editingDevice={editingDevice}
                onRecalibrate={handleOpenCalibration}
              />
            )}

            <FormActionsFooter
              helperText={helperText}
              submitLabel={isEditing ? t("deviceForm.saveSubmit") : t("deviceForm.addSubmit")}
              canSubmit={isValid && isDirty}
              saving={saving}
              onCancel={handleClose}
              onSubmit={handleSave}
            />
          </>
        )}
      </Stack>
    </Modal>
  );
}
