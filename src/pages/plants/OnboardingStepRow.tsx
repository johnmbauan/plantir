import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button, Group, Stack, Text, ThemeIcon } from "@mantine/core";
import { IconCheck, IconChevronRight } from "@tabler/icons-react";
import type { OnboardingStep } from "@/constants/onboarding";

/** Holds what the checklist shows for one onboarding step and where the step leads. */
export interface OnboardingChecklistStep {
  key: OnboardingStep;
  icon: ReactNode;
  label: string;
  description: string;
  href: string;
}

interface OnboardingStepRowProps {
  step: OnboardingChecklistStep;
  isDone: boolean;
  /** Whether the row offers "Skip for now". Only steps that are not done can be skipped. */
  isSkippable: boolean;
  onSkip: () => void;
  /** Opens the screen where the step is done. */
  onOpen: () => void;
}

/**
 * Shows one onboarding step. A step that is not done opens its screen when the row or "Go" is
 * clicked; a step that is done is struck through and does nothing.
 */
export default function OnboardingStepRow({
  step,
  isDone,
  isSkippable,
  onSkip,
  onOpen,
}: OnboardingStepRowProps) {
  const { t } = useTranslation();

  return (
    <Group
      gap="sm"
      p="sm"
      style={{
        borderRadius: "var(--mantine-radius-sm)",
        background: isDone ? "var(--mantine-color-green-0)" : "var(--mantine-color-gray-0)",
        cursor: isDone ? "default" : "pointer",
        opacity: isDone ? 0.65 : 1,
        transition: "opacity 0.15s",
      }}
      onClick={() => {
        if (!isDone) onOpen();
      }}
    >
      <ThemeIcon
        radius="xl"
        size="md"
        color={isDone ? "green" : "var(--green-700)"}
        variant={isDone ? "filled" : "light"}
      >
        {isDone ? <IconCheck size={13} /> : step.icon}
      </ThemeIcon>

      {/* At least 160 px for the text: on narrow phones the buttons move to a line of their own. */}
      <Stack gap={0} style={{ flex: "1 1 160px" }}>
        <Text size="sm" fw={500} td={isDone ? "line-through" : undefined} c={isDone ? "dimmed" : undefined}>
          {step.label}
        </Text>
        {!isDone && (
          <Text size="xs" c="dimmed">
            {step.description}
          </Text>
        )}
      </Stack>

      {!isDone && (
        <Group gap={4} wrap="nowrap" ml="auto" onClick={(e) => e.stopPropagation()}>
          {isSkippable && (
            <Button variant="subtle" color="gray" size="compact-sm" onClick={onSkip}>
              {t("onboarding.skip")}
            </Button>
          )}
          <Button
            variant="subtle"
            size="compact-sm"
            rightSection={<IconChevronRight size={14} />}
            onClick={onOpen}
          >
            {t("common.go")}
          </Button>
        </Group>
      )}
    </Group>
  );
}
