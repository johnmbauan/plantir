import type { Translate } from "@/i18n/translate";
import { isPasswordStrongEnough } from "@/utils/passwordSetup";

/** Works out what is wrong with a new password and its confirmation, or gives null when both are fine. */
export function getNewPasswordError(password: string, confirmPassword: string, t: Translate): string | null {
  if (!isPasswordStrongEnough(password)) return t("auth.passwordRequirements");
  if (password !== confirmPassword) return t("auth.passwordsDoNotMatch");
  return null;
}
