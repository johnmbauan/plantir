import { Group } from "@mantine/core";
import BrandLogo from "@/components/ui/BrandLogo";
import GuestLanguageToggle from "@/components/ui/GuestLanguageToggle";

/**
 * Shows the logo at the top of the sign-in cards, with the language switch beside it, so that
 * someone who is not signed in can read the page in their language.
 */
export default function SignInHeader() {
  return (
    <Group justify="space-between" align="center" gap="sm" wrap="wrap">
      <BrandLogo variant="auth" />
      <GuestLanguageToggle />
    </Group>
  );
}
