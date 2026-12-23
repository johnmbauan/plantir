import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Paper, Stack, Group, Text, ActionIcon } from "@mantine/core";
import { IconLeaf, IconCpu, IconBell, IconMapPin, IconX } from "@tabler/icons-react";
import { PLANTS_PATH, SENSORS_PATH } from "@/constants/routes";
import { isSkippableOnboardingStep } from "@/constants/onboarding";
import {
  isOnboardingStepComplete,
  isOnboardingStepSkipped,
  isOnboardingVisible,
} from "@/services/onboardingService";
import OnboardingStepRow, { type OnboardingChecklistStep } from "./OnboardingStepRow";
import { useOnboardingProgress } from "./useOnboardingProgress";

/**
 * Shows the getting-started checklist until every step is done or the user dismisses it.
 * The list of steps below is a plain mapping of step to icon, text and address, so it stays whole.
 */
export default function OnboardingChecklist() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { progress, skipStep, dismiss } = useOnboardingProgress();

  if (!progress || !isOnboardingVisible(progress)) {
    return null;
  }

  const steps: OnboardingChecklistStep[] = [
    {
      key: "plants",
      icon: <IconLeaf size={15} />,
      label: t("onboarding.steps.plants.label"),
      description: t("onboarding.steps.plants.description"),
      href: `${PLANTS_PATH}?addPlant=1`,
    },
    {
      key: "devices",
      icon: <IconCpu size={15} />,
      label: t("onboarding.steps.devices.label"),
      description: t("onboarding.steps.devices.description"),
      href: `${SENSORS_PATH}?register=1`,
    },
    {
      key: "location",
      icon: <IconMapPin size={15} />,
      label: t("onboarding.steps.location.label"),
      description: t("onboarding.steps.location.description"),
      href: `${PLANTS_PATH}?setLocation=1`,
    },
    {
      key: "notifications",
      icon: <IconBell size={15} />,
      label: t("onboarding.steps.notifications.label"),
      description: t("onboarding.steps.notifications.description"),
      // Opening Settings from here counts as reviewing it, since every choice already has a value.
      href: "/settings?review=notifications",
    },
  ];

  const visibleSteps = steps.filter(
    (step) =>
      isOnboardingStepComplete(progress, step.key) || !isOnboardingStepSkipped(progress, step.key),
  );
  const completedCount = steps.filter((step) => isOnboardingStepComplete(progress, step.key)).length;

  return (
    <Paper shadow="xs" radius="md" p="lg" className="surface-card">
      <Group justify="space-between" mb="md" align="flex-start" wrap="nowrap">
        <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
          <Text className="card-title">
            {t("onboarding.title")}
          </Text>
          <Text size="sm" c="dimmed">
            {t("onboarding.progress", { completed: completedCount, total: steps.length })}
          </Text>
        </Stack>
        <ActionIcon
          variant="subtle"
          color="gray"
          aria-label={t("onboarding.dismissAria")}
          onClick={dismiss}
        >
          <IconX size={16} />
        </ActionIcon>
      </Group>

      <Stack gap="xs">
        {visibleSteps.map((step) => {
          const isDone = isOnboardingStepComplete(progress, step.key);
          return (
            <OnboardingStepRow
              key={step.key}
              step={step}
              isDone={isDone}
              isSkippable={!isDone && isSkippableOnboardingStep(step.key)}
              onSkip={() => {
                if (isSkippableOnboardingStep(step.key)) skipStep(step.key);
              }}
              onOpen={() => navigate(step.href)}
            />
          );
        })}
      </Stack>
    </Paper>
  );
}
