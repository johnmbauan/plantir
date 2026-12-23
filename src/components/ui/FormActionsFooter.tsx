import { Button, Group, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

interface FormModalFooterProps {
  helperText?: string;
  submitLabel: string;
  savingLabel?: string;
  canSubmit: boolean;
  saving: boolean;
  onCancel: () => void;
  onSubmit: () => void;
  sticky?: boolean;
}

export function FormActionsFooter({
  helperText,
  submitLabel,
  savingLabel,
  canSubmit,
  saving,
  onCancel,
  onSubmit,
  sticky = true,
}: FormModalFooterProps) {
  const { t } = useTranslation();
  const resolvedSavingLabel = savingLabel ?? t("common.saving");

  return (
    <Group
      justify="space-between"
      mt="md"
      style={
        sticky
          ? {
              position: "sticky",
              bottom: 0,
              // Above a slider's handle, which Mantine puts at 3, when the form scrolls under the footer.
              zIndex: 4,
              borderTop: "1px solid var(--mantine-color-gray-3)",
              background: "var(--mantine-color-body)",
              paddingTop: 12,
              paddingBottom: 12,
            }
          : undefined
      }
    >
      <Text size="xs" c="dimmed">
        {helperText ?? " "}
      </Text>
      <Group className="dialog-actions">
        <Button variant="default" onClick={onCancel} disabled={saving}>
          {t("common.cancel")}
        </Button>
        <Button onClick={onSubmit} disabled={!canSubmit || saving} loading={saving}>
          {saving ? resolvedSavingLabel : submitLabel}
        </Button>
      </Group>
    </Group>
  );
}
