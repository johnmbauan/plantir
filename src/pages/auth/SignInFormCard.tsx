import type { FormEvent, ReactNode } from "react";
import { Paper, Text, Stack } from "@mantine/core";
import SignInBackground from "./SignInBackground";
import SignInHeader from "./SignInHeader";

interface SignInFormCardProps {
  subtitle: string;
  /** Holds what went wrong, shown in red. It takes the place of the notice. */
  error?: string | null;
  /** Holds a message for the person, such as why they were sent back here. */
  notice?: string | null;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  /** Holds the form's fields, buttons and links. */
  children: ReactNode;
}

/** Shows a sign-in form on its card over the garden background, under the Plantir header and a subtitle. */
export default function SignInFormCard({ subtitle, error, notice, onSubmit, children }: SignInFormCardProps) {
  const message = error ?? notice;

  return (
    <SignInBackground>
      <Paper
        component="form"
        onSubmit={onSubmit}
        shadow="sm"
        radius="md"
        p="xl"
        w={360}
        className="surface-card"
      >
        <Stack gap="md">
          <Stack gap={4}>
            <SignInHeader />
            <Text size="sm" c="dimmed">
              {subtitle}
            </Text>
          </Stack>

          {message && (
            <Text size="sm" c={error ? "red" : "dimmed"}>
              {message}
            </Text>
          )}

          {children}
        </Stack>
      </Paper>
    </SignInBackground>
  );
}
