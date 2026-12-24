import { Stack, Text } from "@mantine/core";

interface DialogTitleWithSubtitleProps {
  title: string;
  /** Names what the dialog is about, such as the plant or the sensor it edits. */
  subtitle: string;
}

/** Shows a dialog's title with a smaller grey line under it, as the dialogs that edit a plant or a sensor do. */
export function DialogTitleWithSubtitle({ title, subtitle }: DialogTitleWithSubtitleProps) {
  return (
    <Stack gap={2}>
      <Text inherit>{title}</Text>
      <Text size="sm" ff="text" c="dimmed">
        {subtitle}
      </Text>
    </Stack>
  );
}
