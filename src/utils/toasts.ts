import { notifications } from "@mantine/notifications";
import i18n from "@/i18n";
import { getErrorMessage } from "@/utils/error";

/**
 * Shows a red toast that says what went wrong.
 * - `problem` is the error that happened, shown in the person's language, or a text to show as it is.
 * - `title` defaults to "Error" in the person's language.
 */
export function showErrorToast(problem: unknown, title: string = i18n.t("common.error")): void {
  const message = typeof problem === "string" ? problem : getErrorMessage(problem);
  notifications.show({ color: "red", title, message });
}

/** Shows a green toast that says something worked. */
export function showSuccessToast(title: string, message: string): void {
  notifications.show({ color: "green", title, message });
}
