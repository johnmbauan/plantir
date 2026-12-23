import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/context/AuthContext";
import supabase from "@/supabase";
import PageLoading from "@/components/ui/PageLoading";
import { LOGIN_PATH, SET_PASSWORD_PATH } from "@/constants/routes";
import { needsPasswordSetup } from "@/utils/passwordSetup";
import { getErrorMessage } from "@/utils/error";
import SignInFormCard from "./SignInFormCard";
import NewPasswordFields from "./NewPasswordFields";
import { getNewPasswordError } from "./getNewPasswordError";

/**
 * Lets a person who opened the link from a password reset email choose a new password.
 * Afterwards it signs them out, so they sign in again with the new password.
 */
export default function ResetPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { session, user, loading } = useAuth();
  const authUser = user ?? session?.user;
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;

    if (!session) {
      navigate(LOGIN_PATH, {
        replace: true,
        state: { message: t("auth.resetPassword.recoveryExpired") },
      });
      return;
    }

    if (needsPasswordSetup(authUser)) {
      navigate(SET_PASSWORD_PATH, { replace: true });
    }
  }, [loading, session, authUser, navigate, t]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const passwordError = getNewPasswordError(password, confirmPassword, t);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      await supabase.auth.signOut();
      navigate(LOGIN_PATH, {
        replace: true,
        state: { message: t("auth.resetPassword.passwordUpdated") },
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <PageLoading />;
  }

  if (!session || needsPasswordSetup(authUser)) {
    return null;
  }

  return (
    <SignInFormCard subtitle={t("auth.resetPassword.subtitle")} error={error} onSubmit={handleSubmit}>
      <NewPasswordFields
        passwordLabel={t("auth.resetPassword.newPassword")}
        confirmPasswordLabel={t("auth.resetPassword.confirmNewPassword")}
        password={password}
        confirmPassword={confirmPassword}
        onPasswordChange={setPassword}
        onConfirmPasswordChange={setConfirmPassword}
      />

      <Button type="submit" loading={submitting} fullWidth mt="xs">
        {t("auth.resetPassword.submit")}
      </Button>
    </SignInFormCard>
  );
}
