import { useMemo, useState } from "react";
import {
  Badge,
  Button,
  Group,
  Stack,
  Table,
  Text,
  Title,
} from "@mantine/core";
import {
  clearFirmwareOverridesForRelease,
  publishFirmwareToFleet,
  type FirmwareBoard,
  type FirmwareRelease,
} from "@/admin/adminService";
import { AdminTabLayout } from "@/admin/components/AdminTabLayout";
import { AssignFirmwareModal } from "@/admin/components/AssignFirmwareModal";
import { FirmwareUploadForm } from "@/admin/components/FirmwareUploadForm";
import { RefreshButton } from "@/admin/components/RefreshButton";
import { TableLoadingRows } from "@/components/ui/TableLoadingRows";
import { TableEmptyRow } from "@/components/ui/TableEmptyRow";
import { useTranslation } from "react-i18next";
import { useFirmwareTab } from "@/admin/hooks/useFirmwareTab";
import { showErrorToast, showSuccessToast } from "@/utils/toasts";

/** Holds the toasts that say how an action on a release went. */
interface ReleaseActionToasts {
  successTitle: string;
  successMessage: string;
  failureTitle: string;
}

/** Lists the firmware releases per board, and lets an admin upload, publish, assign and clear them. */
export function FirmwareTab() {
  const { t } = useTranslation();
  const { releases, channels, loading, refresh } = useFirmwareTab();
  const [assignRelease, setAssignRelease] = useState<FirmwareRelease | null>(null);
  const [busyReleaseId, setBusyReleaseId] = useState<number | null>(null);

  const fleetByBoard = useMemo(() => {
    const map = new Map<FirmwareBoard, number>();
    for (const channel of channels) {
      map.set(channel.board, channel.releaseId);
    }
    return map;
  }, [channels]);

  /** Runs one action on a release with its buttons turned off, says how it went, and loads the list again. */
  async function runReleaseAction(
    release: FirmwareRelease,
    applyAction: () => Promise<unknown>,
    toasts: ReleaseActionToasts,
  ) {
    setBusyReleaseId(release.id);
    try {
      await applyAction();
      showSuccessToast(toasts.successTitle, toasts.successMessage);
      await refresh();
    } catch (err) {
      showErrorToast(err, toasts.failureTitle);
    } finally {
      setBusyReleaseId(null);
    }
  }

  function handlePublish(release: FirmwareRelease) {
    const releaseNames = { board: release.board, version: release.version, semver: release.semver };
    return runReleaseAction(release, () => publishFirmwareToFleet(release.board, release.id), {
      successTitle: t("admin.firmware.publishedTitle"),
      successMessage: t("admin.firmware.publishedMessage", releaseNames),
      failureTitle: t("admin.firmware.publishFailedTitle"),
    });
  }

  function handleClearOverrides(release: FirmwareRelease) {
    const releaseNames = { board: release.board, version: release.version, semver: release.semver };
    return runReleaseAction(release, () => clearFirmwareOverridesForRelease(release.id), {
      successTitle: t("admin.firmware.clearedTitle"),
      successMessage: t("admin.firmware.clearedMessage", releaseNames),
      failureTitle: t("admin.firmware.clearFailedTitle"),
    });
  }

  const header = (
    <Group justify="space-between" align="flex-start" wrap="wrap">
      <Stack gap={4}>
        <Title order={4}>{t("admin.firmware.title")}</Title>
        <Text size="sm" c="dimmed">
          {t("admin.firmware.description")}
        </Text>
      </Stack>
      <RefreshButton onClick={() => void refresh()} label={t("admin.firmware.refreshLabel")} />
    </Group>
  );

  return (
    <AdminTabLayout header={header}>
      <Stack gap="xl">
        <FirmwareUploadForm releases={releases} onUploaded={() => void refresh()} />

        <Stack gap="xs">
          <Text fw={600} size="sm">{t("admin.firmware.fleetChannels")}</Text>
          {(["esp32c5", "esp32c6"] as const).map((board) => {
            const channel = channels.find((row) => row.board === board);
            const release = channel?.release;
            return (
              <Group key={board} gap="sm">
                <Badge variant="light">{board}</Badge>
                <Text size="sm">
                  {release
                    ? t("admin.firmware.channelRelease", {
                        version: release.version,
                        semver: release.semver,
                        label: release.label ? ` (${release.label})` : "",
                      })
                    : t("admin.firmware.noPublishedRelease")}
                </Text>
              </Group>
            );
          })}
        </Stack>

        <Table.ScrollContainer minWidth={800}>
          <Table verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t("admin.firmware.colBoard")}</Table.Th>
                <Table.Th>{t("admin.firmware.colOta")}</Table.Th>
                <Table.Th>{t("admin.firmware.colSemver")}</Table.Th>
                <Table.Th>{t("admin.firmware.colLabel")}</Table.Th>
                <Table.Th>{t("admin.firmware.colCreated")}</Table.Th>
                <Table.Th>{t("admin.firmware.colStatus")}</Table.Th>
                <Table.Th>{t("admin.firmware.colActions")}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {loading ? (
                <TableLoadingRows rowCount={4} columnCount={7} />
              ) : releases.length === 0 ? (
                <TableEmptyRow columnCount={7} message={t("admin.firmware.noReleasesYet")} />
              ) : (
                releases.map((release) => {
                  const isFleet = fleetByBoard.get(release.board) === release.id;
                  const busy = busyReleaseId === release.id;
                  return (
                    <Table.Tr key={release.id}>
                      <Table.Td>
                        <Badge variant="outline" size="sm">{release.board}</Badge>
                      </Table.Td>
                      <Table.Td fw={600}>v{release.version}</Table.Td>
                      <Table.Td>
                        <Text size="sm" ff="monospace">{release.semver}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" c={release.label ? undefined : "dimmed"}>
                          {release.label || t("common.emDash")}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" c="dimmed">
                          {release.createdAt
                            ? new Date(release.createdAt).toLocaleDateString()
                            : t("common.emDash")}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        {isFleet ? (
                          <Badge color="green" variant="light" size="sm">{t("admin.firmware.statusFleet")}</Badge>
                        ) : (
                          <Badge color="gray" variant="light" size="sm">{t("admin.firmware.statusStaged")}</Badge>
                        )}
                      </Table.Td>
                      <Table.Td>
                        <Group gap="xs">
                          <Button
                            size="xs"
                            variant="light"
                            loading={busy}
                            disabled={isFleet}
                            onClick={() => void handlePublish(release)}
                          >
                            {t("admin.firmware.publish")}
                          </Button>
                          <Button
                            size="xs"
                            variant="default"
                            disabled={busy}
                            onClick={() => setAssignRelease(release)}
                          >
                            {t("admin.firmware.assign")}
                          </Button>
                          <Button
                            size="xs"
                            variant="subtle"
                            color="red"
                            loading={busy}
                            onClick={() => void handleClearOverrides(release)}
                          >
                            {t("admin.firmware.clearOverrides")}
                          </Button>
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  );
                })
              )}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Stack>

      <AssignFirmwareModal
        release={assignRelease}
        opened={assignRelease !== null}
        onClose={() => setAssignRelease(null)}
        onAssigned={() => void refresh()}
      />
    </AdminTabLayout>
  );
}
