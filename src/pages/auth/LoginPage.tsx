import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { TextInput, PasswordInput, Button, Anchor } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useNativeValidation } from "./useNativeValidation";
import { useRedirectWhenSignedIn } from "./useRedirectWhenSignedIn";
import SignInFormCard from "./SignInFormCard";
import supabase from "@/supabase";
import { FORGOT_PASSWORD_PATH, PLANTS_PATH } from "@/constants/routes";
import { getErrorMessage } from "@/utils/error";

/** Lets a person sign in with their email and password, and shows why they were sent here, if they were. */
export default function LoginPage() {
  const { t } = useTranslation();
  const { emailInputProps, requiredInputProps } = useNativeValidation();
  const navigate = useNavigate();
  const location = useLocation();
  const { isPageHidden } = useRedirectWhenSignedIn();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inviteMessage = (location.state as { message?: string } | null)?.message ?? null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      navigate(PLANTS_PATH, { replace: true });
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
    <SignInFormCard subtitle={t("auth.login.subtitle")} error={error} notice={inviteMessage} onSubmit={handleSubmit}>
      <TextInput
        label={t("auth.login.email")}
        type="email"
        value={email}
        onChange={(e) => setEmail(e.currentTarget.value)}
        required
        autoComplete="email"
        {...emailInputProps}
      />

      <PasswordInput
        label={t("auth.login.password")}
        value={password}
        onChange={(e) => setPassword(e.currentTarget.value)}
        required
        autoComplete="current-password"
        {...requiredInputProps}
      />

      <Button type="submit" loading={submitting} fullWidth mt="xs">
        {t("auth.login.signIn")}
      </Button>

      <Anchor component={Link} to={FORGOT_PASSWORD_PATH} className="touch-target" size="sm" ta="center">
        {t("auth.login.forgotPassword")}
      </Anchor>
    </SignInFormCard>
  );
}
