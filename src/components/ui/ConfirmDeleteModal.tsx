import { useState, type ReactNode } from "react";
import { Modal, Text, Button, Group } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { showErrorToast } from "@/utils/toasts";

interface ConfirmDeleteModalProps {
  opened: boolean;
  title: string;
  /** Holds the words that say what will be deleted and what happens after. */
  children: ReactNode;
  onClose: () => void;
  /** Deletes the thing. When it throws, the modal shows an error toast and stays open. */
  onConfirm: () => Promise<void>;
}

/**
 * Asks the person to confirm a deletion, with Cancel and a red Delete button.
 * The Delete button shows that it is working until the deletion ends, so it cannot be pressed twice.
 */
export default function ConfirmDeleteModal({ opened, title, children, onClose, onConfirm }: ConfirmDeleteModalProps) {
  const { t } = useTranslation();
  const [isDeleting, setIsDeleting] = useState(false);

  const confirmDeletion = async () => {
    setIsDeleting(true);
    try {
      await onConfirm();
    } catch (err) {
      console.error(err);
      showErrorToast(err);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Modal opened={opened} onClose={onClose} title={title} size="sm" closeButtonProps={{ "aria-label": t("common.close") }}>
      <Text size="sm" mb="lg">
        {children}
      </Text>
      <Group justify="flex-end" className="dialog-actions">
        <Button variant="default" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button color="red" onClick={() => void confirmDeletion()} loading={isDeleting}>
          {t("common.delete")}
        </Button>
      </Group>
    </Modal>
  );
}
