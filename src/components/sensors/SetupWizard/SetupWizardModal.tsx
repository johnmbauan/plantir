import type { ReactNode } from "react";
import { Modal, Stepper, Group } from "@mantine/core";
import { useIsPhone } from "@/hooks/useScreenSize";

interface SetupWizardModalProps {
  opened: boolean;
  onClose: () => void;
  title: string;
  /** Holds the words a screen reader says for the close button. */
  closeLabel: string;
  activeStep: number;
  /** Goes back to a step the person clicks. Without it, the steps cannot be clicked. */
  onStepClick?: (step: number) => void;
  /** Holds the wizard's Stepper.Step and Stepper.Completed parts. */
  children: ReactNode;
  /** Holds the buttons under the steps. */
  actions: ReactNode;
}

/**
 * Shows a sensor setup wizard: a modal with a row of steps and the buttons under them.
 * It fills the screen on a phone, and a click outside it does not close it, so the person does not lose their progress.
 */
export default function SetupWizardModal({
  opened,
  onClose,
  title,
  closeLabel,
  activeStep,
  onStepClick,
  children,
  actions,
}: SetupWizardModalProps) {
  const isPhone = useIsPhone();

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={title}
      size="lg"
      fullScreen={isPhone}
      classNames={{ content: "setup-wizard" }}
      closeOnClickOutside={false}
      closeButtonProps={{ "aria-label": closeLabel }}
    >
      <Stepper
        active={activeStep}
        onStepClick={onStepClick}
        allowNextStepsSelect={false}
        size="sm"
        iconSize={22}
        wrap={false}
        className="setup-stepper"
      >
        {children}
      </Stepper>

      <Group justify="space-between" mt="xl" className="dialog-actions setup-wizard__actions">
        {actions}
      </Group>
    </Modal>
  );
}
