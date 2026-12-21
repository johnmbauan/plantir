import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Table,
  Button,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconCpu } from "@tabler/icons-react";
import { fetchDevices } from "@/services/deviceService";
import { notifications } from "@mantine/notifications";
import { fetchPlants } from "@/services/plantService";
import { useTranslation } from "react-i18next";
import { PLANTS_PATH, buildPlantPagePath } from "@/constants/routes";
import type { Device, EnrichedPlant } from "@/types";
import { buildPlantAssignmentOptions } from "@/components/DeviceFormModal/plantOptions";
import { getErrorMessage } from "@/utils/error";
import type { SortDirection } from "@/utils/sort";
import { nextSortState } from "@/utils/sort";
import DeviceFormModal from "@/components/DeviceFormModal";
import DeviceDeleteModal from "@/components/DeviceDeleteModal";
import DeviceRegistrationWizard from "@/components/DeviceRegistrationWizard";
import { readSavedSetupProgress } from "@/components/DeviceRegistrationWizard/savedSetupProgress";
import { useAuth } from "@/context/AuthContext";
import DeviceCalibrationWizard from "@/components/DeviceCalibrationWizard";
import SensorTableRow from "@/pages/sensors/SensorTableRow";
import {
  deviceMatchesSearch,
  sortDevicesByColumn,
  type SensorSortKey,
} from "@/pages/sensors/utils";
import PlantFilterSearch from "@/components/PlantFilterSearch";
import { SortableTh } from "@/components/shared/SortableTh";
import { TableLoadingRows } from "@/components/shared/TableLoadingRows";
import { markOnboardingStepComplete } from "@/services/onboardingService";

const COLUMN_COUNT = 6;

/** Holds a column of the Sensors table. A column without a sort key cannot be sorted. */
interface SensorColumn {
  label: string;
  sortKey?: SensorSortKey;
}

/**
 * Shows the Sensors page, where the person sets up, calibrates, edits and deletes their sensors.
 * What a sensor needs from the person is said on the Plants page, next to its plant.
 */
export default function SensorsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [devices, setDevices] = useState<Device[]>([]);
  const [plants, setPlants] = useState<EnrichedPlant[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SensorSortKey>("serial");
  const [sortDir, setSortDir] = useState<SortDirection>("asc");

  const [editingDevice, setEditingDevice] = useState<Device | null>(null);
  const [opened, { open, close }] = useDisclosure(false);
  // Reopens setup that the person left unfinished, for example when joining the sensor's Wi-Fi
  // cut the phone off the internet and the page reloaded.
  const [hasUnfinishedSetup] = useState(() => (user ? readSavedSetupProgress(user.id) !== null : false));
  const [wizardOpened, { open: openWizard, close: closeWizard }] = useDisclosure(hasUnfinishedSetup);

  const [deviceToDelete, setDeviceToDelete] = useState<Device | null>(null);
  const [deleteOpened, { open: openDelete, close: closeDelete }] = useDisclosure(false);

  const [calibratingDevice, setCalibratingDevice] = useState<Device | null>(null);
  const [calibrationOpened, { open: openCalibration, close: closeCalibration }] = useDisclosure(false);
  const returnAfterFirstDeviceRef = useRef<Promise<boolean> | boolean>(false);
  const finishDeviceOnboardingAfterCalibrationRef = useRef(false);

  function finishFirstDeviceOnboardingIfNeeded() {
    void Promise.resolve(returnAfterFirstDeviceRef.current).then((shouldReturn) => {
      returnAfterFirstDeviceRef.current = false;
      if (shouldReturn) navigate(PLANTS_PATH);
    });
  }

  const COLUMNS: SensorColumn[] = [
    { sortKey: "serial", label: t("devicesTab.columns.serialNumber") },
    { sortKey: "plant", label: t("devicesTab.columns.plant") },
    { label: t("devicesTab.columns.battery") },
    { label: t("devicesTab.columns.lastReading") },
    { sortKey: "interval", label: t("devicesTab.columns.interval") },
  ];

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [deviceData, plantData] = await Promise.all([fetchDevices(), fetchPlants()]);
      setDevices(deviceData);
      setPlants(plantData);
    } catch (err) {
      console.error(err);
      notifications.show({ color: "red", title: t("common.error"), message: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [t]);

  const reloadData = () => void loadData();

  /** Closes the setup guide, and forgets the plant that a plant's page asked it to choose. */
  const closeSetupWizard = () => {
    closeWizard();
    if (!searchParams.has("plantId")) return;
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      next.delete("plantId");
      return next;
    }, { replace: true });
  };

  const handleOpenEdit = (device?: Device) => {
    setEditingDevice(device ?? null);
    open();
  };

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const editDeviceId = searchParams.get("deviceId");
    if (!editDeviceId || loading || devices.length === 0) return;
    const device = devices.find((d) => d.id === Number(editDeviceId));
    if (device) {
      // Open edit modal from URL deep-link once data is ready.
      handleOpenEdit(device);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete("deviceId");
        return next;
      }, { replace: true });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, devices]);

  useEffect(() => {
    if (searchParams.get("register") !== "1" || loading) return;
    openWizard();
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("register");
      return next;
    }, { replace: true });
  }, [loading, searchParams, openWizard, setSearchParams]);

  const registrationPlantOptions = useMemo(
    () => buildPlantAssignmentOptions(plants),
    [plants],
  );

  const deviceFormPlantOptions = useMemo(
    () => buildPlantAssignmentOptions(plants, editingDevice?.id ?? null),
    [plants, editingDevice?.id],
  );

  const handleDeletePrompt = (device: Device) => {
    setDeviceToDelete(device);
    openDelete();
  };

  const handleOpenCalibration = (device: Device) => {
    setCalibratingDevice(device);
    openCalibration();
  };

  const handleSort = (key: string) => {
    const next = nextSortState(sortKey, sortDir, key as SensorSortKey);
    setSortKey(next.sortKey);
    setSortDir(next.sortDir);
  };

  const openPlant = (plantId: number) => {
    navigate(buildPlantPagePath(plantId));
  };

  const plantById = useMemo(() => new Map(plants.map((plant) => [plant.id, plant])), [plants]);

  const visible = useMemo(() => {
    const filtered = devices.filter((d) => deviceMatchesSearch(d, search));
    return sortDevicesByColumn(filtered, sortKey, sortDir);
  }, [devices, search, sortKey, sortDir]);

  return (
    <Stack gap="md">
      <div>
        <Title order={2}>{t("sensorsPage.title")}</Title>
        <Text mt={6} maw={640}>{t("sensorsPage.description")}</Text>
      </div>

      <div className="filter-toolbar center-tab-toolbar">
        <PlantFilterSearch
          value={search}
          onChange={setSearch}
          placeholder={t("plantFilter.searchDevicesPlaceholder")}
          searchLabel={t("plantFilter.searchDevicesAria")}
        />
        <div className="center-tab-toolbar__actions">
          <Button leftSection={<IconCpu size={16} />} onClick={openWizard}>
            {t("devicesTab.registerNewDevice")}
          </Button>
        </div>
      </div>

      <Table.ScrollContainer minWidth={760} className="stacked-table">
        <Table verticalSpacing="sm">
          <Table.Thead>
            <Table.Tr>
              {COLUMNS.map((column) => column.sortKey ? (
                <SortableTh
                  key={column.label}
                  label={column.label}
                  columnKey={column.sortKey}
                  activeKey={sortKey}
                  direction={sortDir}
                  onSort={handleSort}
                />
              ) : (
                <Table.Th key={column.label} className="stacked-table__unsortable">{column.label}</Table.Th>
              ))}
              <Table.Th w={100} className="stacked-table__actions">{t("devicesTab.columns.actions")}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {loading ? (
              <TableLoadingRows rowCount={4} columnCount={COLUMN_COUNT} />
            ) : visible.length === 0 ? (
              <Table.Tr>
                <Table.Td colSpan={COLUMN_COUNT}>
                  <Stack align="center" gap="xs" py="xl">
                    {devices.length === 0 ? (
                      <>
                        <Text fw={500}>{t("devicesTab.emptyTitle")}</Text>
                        <Text size="sm" c="dimmed" ta="center" maw={360}>
                          {t("devicesTab.emptyDescription")}
                        </Text>
                        <Button
                          size="sm"
                          mt="xs"
                          leftSection={<IconCpu size={14} />}
                          onClick={openWizard}
                        >
                          {t("devicesTab.registerFirstDevice")}
                        </Button>
                      </>
                    ) : (
                      <Text size="sm" c="dimmed">{t("devicesTab.noSearchMatch")}</Text>
                    )}
                  </Stack>
                </Table.Td>
              </Table.Tr>
            ) : (
              visible.map((device) => (
                <SensorTableRow
                  key={device.id}
                  device={device}
                  plant={device.plantId != null ? (plantById.get(device.plantId) ?? null) : null}
                  onEdit={handleOpenEdit}
                  onDelete={handleDeletePrompt}
                  onCalibrate={handleOpenCalibration}
                  onOpenPlant={openPlant}
                />
              ))
            )}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>

      <DeviceRegistrationWizard
        opened={wizardOpened}
        onClose={closeSetupWizard}
        plantOptions={registrationPlantOptions}
        initialPlantId={Number(searchParams.get("plantId")) || null}
        onRegistered={() => {
          returnAfterFirstDeviceRef.current = markOnboardingStepComplete("devices").then(
            (result) => result.newlyCompleted,
          );
          reloadData();
        }}
        onCalibrated={reloadData}
        onFinished={finishFirstDeviceOnboardingIfNeeded}
        onUseSerialNumber={() => handleOpenEdit()}
      />

      <DeviceFormModal
        opened={opened}
        onClose={close}
        editingDevice={editingDevice}
        plantOptions={deviceFormPlantOptions}
        onSaved={() => {
          if (editingDevice == null) {
            returnAfterFirstDeviceRef.current = markOnboardingStepComplete("devices").then(
              (result) => result.newlyCompleted,
            );
          }
          reloadData();
        }}
        onFinished={() => {
          if (!finishDeviceOnboardingAfterCalibrationRef.current) {
            finishFirstDeviceOnboardingIfNeeded();
          }
        }}
        onOpenCalibration={(device) => {
          if (editingDevice == null) {
            finishDeviceOnboardingAfterCalibrationRef.current = true;
          }
          handleOpenCalibration(device);
        }}
      />

      <DeviceDeleteModal
        opened={deleteOpened}
        onClose={closeDelete}
        device={deviceToDelete}
        onDeleted={reloadData}
      />

      <DeviceCalibrationWizard
        opened={calibrationOpened}
        onClose={() => {
          closeCalibration();
          setCalibratingDevice(null);
          if (finishDeviceOnboardingAfterCalibrationRef.current) {
            finishDeviceOnboardingAfterCalibrationRef.current = false;
            finishFirstDeviceOnboardingIfNeeded();
          }
        }}
        deviceId={calibratingDevice?.id ?? null}
        onCalibrated={reloadData}
      />
    </Stack>
  );
}
