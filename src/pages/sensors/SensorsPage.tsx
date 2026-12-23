import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button, Stack, Text, Title } from "@mantine/core";
import { IconCpu } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { buildPlantPagePath } from "@/constants/routes";
import type { Device } from "@/types";
import { buildPlantAssignmentOptions } from "@/components/sensors/PlantAssignmentSelect/plantOptions";
import DeviceCalibrationWizard from "@/components/sensors/DeviceCalibrationWizard";
import SearchFilterInput from "@/components/ui/SearchFilterInput";
import { useAuth } from "@/context/AuthContext";
import { useConsumeSearchParam, useRemoveSearchParam } from "@/hooks/useConsumeSearchParam";
import DeviceFormModal from "./DeviceFormModal";
import DeviceDeleteModal from "./DeviceDeleteModal";
import DeviceRegistrationWizard from "./DeviceRegistrationWizard";
import { readSavedSetupProgress } from "./DeviceRegistrationWizard/savedSetupProgress";
import SensorsTable from "./SensorsTable";
import { deviceMatchesSearch } from "./utils";
import { useSensorsData } from "./useSensorsData";
import { useSensorDialog, type SensorDialog } from "./useSensorDialog";
import { useFirstSensorOnboarding } from "./useFirstSensorOnboarding";

/**
 * Shows the Sensors page, where the person sets up, calibrates, edits and deletes their sensors.
 * What a sensor needs from the person is said on the Plants page, next to its plant.
 */
export default function SensorsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const removeSearchParam = useRemoveSearchParam();
  const [search, setSearch] = useState("");
  const { devices, plants, isLoading, reload } = useSensorsData();
  const onboarding = useFirstSensorOnboarding();
  // Reopens setup that the person left unfinished, for example when joining the sensor's Wi-Fi
  // cut the phone off the internet and the page reloaded.
  const [initialDialog] = useState<SensorDialog | null>(() =>
    user && readSavedSetupProgress(user.id) !== null ? { kind: "setUpSensor" } : null,
  );
  const { currentDialog, lastDialogByKind, openDialog, closeDialog } = useSensorDialog(initialDialog);
  const editingDevice = lastDialogByKind.editSensor?.device ?? null;

  const openSetupWizard = () => openDialog({ kind: "setUpSensor" });
  const openDeviceForm = (device: Device | null = null) => openDialog({ kind: "editSensor", device });
  const openCalibration = (device: Device) => openDialog({ kind: "calibrateSensor", device });

  /** Closes the setup guide, and forgets the plant that a plant's page asked it to choose. */
  const closeSetupWizard = () => {
    closeDialog();
    if (searchParams.has("plantId")) removeSearchParam("plantId");
  };

  // A link to a sensor opens its form once the sensors have loaded.
  useConsumeSearchParam(
    "deviceId",
    (deviceId) => {
      const device = devices.find((candidate) => candidate.id === Number(deviceId));
      if (!device) return false;
      openDeviceForm(device);
    },
    { isReady: !isLoading && devices.length > 0 },
  );

  // A link to add a sensor opens the setup guide once the page has loaded.
  useConsumeSearchParam(
    "register",
    (value) => {
      if (value === "1") openSetupWizard();
    },
    { isReady: !isLoading },
  );

  const registrationPlantOptions = useMemo(() => buildPlantAssignmentOptions(plants), [plants]);
  const deviceFormPlantOptions = useMemo(
    () => buildPlantAssignmentOptions(plants, editingDevice?.id ?? null),
    [plants, editingDevice?.id],
  );
  const searchedDevices = useMemo(() => devices.filter((device) => deviceMatchesSearch(device, search)), [devices, search]);

  return (
    <Stack gap="md">
      <div>
        <Title order={2}>{t("sensorsPage.title")}</Title>
        <Text mt={6} maw={640}>{t("sensorsPage.description")}</Text>
      </div>

      <div className="filter-toolbar center-tab-toolbar">
        <SearchFilterInput
          value={search}
          onChange={setSearch}
          placeholder={t("plantFilter.searchDevicesPlaceholder")}
          searchLabel={t("plantFilter.searchDevicesAria")}
        />
        <div className="center-tab-toolbar__actions">
          <Button leftSection={<IconCpu size={16} />} onClick={openSetupWizard}>
            {t("devicesTab.registerNewDevice")}
          </Button>
        </div>
      </div>

      <SensorsTable
        devices={searchedDevices}
        hasNoSensors={devices.length === 0}
        isLoading={isLoading}
        plants={plants}
        onEdit={openDeviceForm}
        onDelete={(device) => openDialog({ kind: "deleteSensor", device })}
        onCalibrate={openCalibration}
        onOpenPlant={(plantId) => navigate(buildPlantPagePath(plantId))}
        onSetUpSensor={openSetupWizard}
      />

      <DeviceRegistrationWizard
        opened={currentDialog?.kind === "setUpSensor"}
        onClose={closeSetupWizard}
        plantOptions={registrationPlantOptions}
        initialPlantId={Number(searchParams.get("plantId")) || null}
        onRegistered={() => {
          onboarding.recordSensorAdded();
          reload();
        }}
        onCalibrated={reload}
        onFinished={onboarding.returnToPlantsIfFirstSensor}
        onUseSerialNumber={() => openDeviceForm()}
      />

      <DeviceFormModal
        opened={currentDialog?.kind === "editSensor"}
        onClose={closeDialog}
        editingDevice={editingDevice}
        plantOptions={deviceFormPlantOptions}
        onSaved={() => {
          if (editingDevice == null) onboarding.recordSensorAdded();
          reload();
        }}
        onFinished={onboarding.finishUnlessCalibrating}
        onOpenCalibration={(device) => {
          if (editingDevice == null) onboarding.waitForCalibration();
          openCalibration(device);
        }}
      />

      <DeviceDeleteModal
        opened={currentDialog?.kind === "deleteSensor"}
        onClose={closeDialog}
        device={lastDialogByKind.deleteSensor?.device ?? null}
        onDeleted={reload}
      />

      <DeviceCalibrationWizard
        opened={currentDialog?.kind === "calibrateSensor"}
        onClose={() => {
          closeDialog();
          onboarding.finishAfterCalibration();
        }}
        deviceId={currentDialog?.kind === "calibrateSensor" ? currentDialog.device.id : null}
        onCalibrated={reload}
      />
    </Stack>
  );
}
