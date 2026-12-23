import { PasswordInput } from "@mantine/core";
import { useNativeValidation } from "./useNativeValidation";

interface NewPasswordFieldsProps {
  passwordLabel: string;
  confirmPasswordLabel: string;
  password: string;
  confirmPassword: string;
  onPasswordChange: (password: string) => void;
  onConfirmPasswordChange: (confirmPassword: string) => void;
}

/** Shows the two fields where a person types a new password and types it again to confirm it. */
export default function NewPasswordFields({
  passwordLabel,
  confirmPasswordLabel,
  password,
  confirmPassword,
  onPasswordChange,
  onConfirmPasswordChange,
}: NewPasswordFieldsProps) {
  const { requiredInputProps } = useNativeValidation();

  return (
    <>
      <PasswordInput
        label={passwordLabel}
        value={password}
        onChange={(e) => onPasswordChange(e.currentTarget.value)}
        required
        autoComplete="new-password"
        {...requiredInputProps}
      />

      <PasswordInput
        label={confirmPasswordLabel}
        value={confirmPassword}
        onChange={(e) => onConfirmPasswordChange(e.currentTarget.value)}
        required
        autoComplete="new-password"
        {...requiredInputProps}
      />
    </>
  );
}
