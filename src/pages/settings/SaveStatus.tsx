import { Group, Loader, Text } from "@mantine/core";
import { IconCheck } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { SaveState } from "./useSaveStatus";

interface Props {
  saveState: SaveState;
}

/** Says quietly whether the last automatic save is under way, done or refused. */
export default function SaveStatus({ saveState }: Props) {
  const { t } = useTranslation();
  return (
    <div role="status" className="save-status">
      {saveState === "saving" && (
        <Group gap={6} wrap="nowrap">
          <Loader size={14} color="green" />
          <Text size="sm" c="dimmed">{t("settings.saveStatus.saving")}</Text>
        </Group>
      )}
      {saveState === "saved" && (
        <Group gap={6} wrap="nowrap">
          <IconCheck size={16} color="var(--green-800)" aria-hidden />
          <Text size="sm" fw={700} c="var(--green-800)">{t("settings.saveStatus.saved")}</Text>
        </Group>
      )}
      {saveState === "failed" && (
        <Text size="sm" fw={500} c="var(--terracotta-800)">{t("settings.saveStatus.failed")}</Text>
      )}
    </div>
  );
}
