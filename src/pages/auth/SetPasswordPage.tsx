import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/context/AuthContext";
import supabase from "@/supabase";
import PageLoading from "@/components/ui/PageLoading";
import { LOGIN_PATH, PLANTS_PATH } from "@/constants/routes";
import { readGuestLocale } from "@/i18n/guestLocale";
import { updateLocale } from "@/services/userSettingsService";
import { clearPendingPasswordSetup, needsPasswordSetup } from "@/utils/passwordSetup";
import { getErrorMessage } from "@/utils/error";
import SignInFormCard from "./SignInFormCard";
import NewPasswordFields from "./NewPasswordFields";
import { getNewPasswordError } from "./getNewPasswordError";

/** Lets a person who opened the link from an invite email choose their first password, then opens their plants. */
export default function SetPasswordPage() {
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
        state: { message: t("auth.setPassword.inviteExpired") },
      });
      return;
    }

    if (!needsPasswordSetup(authUser)) {
      navigate(PLANTS_PATH, { replace: true });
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
      const { error: updateError } = await supabase.auth.updateUser({
        password,
        data: { needs_password_setup: false },
      });
      if (updateError) throw updateError;
      clearPendingPasswordSetup();
      // New accounts are created in Italian. Save the language this person is already reading, so
      // the app and the alert emails match it. The account works without it, so a failure is only logged.
      await updateLocale(readGuestLocale()).catch((err) =>
        console.error("Failed to save the language of a new account:", err),
      );
      navigate(PLANTS_PATH, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <PageLoading />;
  }

  if (!session || !needsPasswordSetup(authUser)) {
    return null;
  }

  return (
    <SignInFormCard subtitle={t("auth.setPassword.subtitle")} error={error} onSubmit={handleSubmit}>
      <NewPasswordFields
        passwordLabel={t("auth.setPassword.password")}
        confirmPasswordLabel={t("auth.setPassword.confirmPassword")}
        password={password}
        confirmPassword={confirmPassword}
        onPasswordChange={setPassword}
        onConfirmPasswordChange={setConfirmPassword}
      />

      <Button type="submit" loading={submitting} fullWidth mt="xs">
        {t("auth.setPassword.submit")}
      </Button>
    </SignInFormCard>
  );
}
