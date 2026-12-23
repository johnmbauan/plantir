import type { ReactNode } from "react";
import { Stack, Text, ThemeIcon } from "@mantine/core";
import { IconCheck } from "@tabler/icons-react";

interface SetupWizardDoneStepProps {
  title: string;
  /** Holds the words under the title. */
  children: ReactNode;
}

/** Shows the last step of a sensor setup wizard: a green tick, a title and what to know next. */
export default function SetupWizardDoneStep({ title, children }: SetupWizardDoneStepProps) {
  return (
    <Stack gap="sm" mt="md" align="center">
      <ThemeIcon radius="xl" size="xl" color="green" variant="light">
        <IconCheck size={24} />
      </ThemeIcon>
      <Text className="card-title">{title}</Text>
      {children}
    </Stack>
  );
}
