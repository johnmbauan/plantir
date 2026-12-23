import { useState } from "react";
import { Link } from "react-router-dom";
import { TextInput, Button, Text, Anchor } from "@mantine/core";
import { useTranslation } from "react-i18next";
import supabase from "@/supabase";
import { LOGIN_PATH, RESET_PASSWORD_PATH } from "@/constants/routes";
import { getErrorMessage } from "@/utils/error";
import { useNativeValidation } from "./useNativeValidation";
import { useRedirectWhenSignedIn } from "./useRedirectWhenSignedIn";
import SignInFormCard from "./SignInFormCard";

/** Builds the address the password reset email links to. */
function getResetPasswordRedirectUrl(): string {
  return `${window.location.origin}${RESET_PASSWORD_PATH}`;
}

/** Lets a person ask for an email with a link to choose a new password. */
export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const { emailInputProps } = useNativeValidation();
  const { isPageHidden } = useRedirectWhenSignedIn();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: getResetPasswordRedirectUrl(),
      });
      if (resetError) throw resetError;
      setSubmitted(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (isPageHidden) {
    return null;
  }

  return (
    <SignInFormCard
      subtitle={submitted ? t("auth.forgotPassword.subtitleSubmitted") : t("auth.forgotPassword.subtitle")}
      error={error}
      onSubmit={handleSubmit}
    >
      {submitted ? (
        <Text size="sm" c="dimmed">
          {t("auth.forgotPassword.submittedHint")}
        </Text>
      ) : (
        <TextInput
          label={t("auth.forgotPassword.email")}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.currentTarget.value)}
          required
          autoComplete="email"
          {...emailInputProps}
        />
      )}

      {!submitted && (
        <Button type="submit" loading={submitting} fullWidth mt="xs">
          {t("auth.forgotPassword.sendResetLink")}
        </Button>
      )}

      <Anchor component={Link} to={LOGIN_PATH} className="touch-target" size="sm" ta="center">
        {t("auth.forgotPassword.backToSignIn")}
      </Anchor>
    </SignInFormCard>
  );
}
