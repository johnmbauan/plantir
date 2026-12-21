import { Button, Center, Paper, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";
import { DASHBOARD_PATH } from "@/constants/routes";
import { useAuth } from "@/context/AuthContext";

/** Shows a way back when the address does not match any page. */
export default function NotFoundPage() {
  const { t } = useTranslation();
  const { session, loading } = useAuth();

  if (loading) return null;

  return (
    <Center component="main" mih="100svh" p="md">
      <Paper shadow="sm" radius="md" p="xl" w="100%" maw={360} style={{ border: "1px solid var(--terracotta-100)" }}>
        <Stack gap="md">
          <BrandLogo />
          <Stack gap={4}>
            <Title order={1} size="h3" c="var(--green-700)">
              {t("notFound.title")}
            </Title>
            <Text size="sm" c="dimmed">
              {t("notFound.body")}
            </Text>
          </Stack>
          <Button component={Link} to={session ? DASHBOARD_PATH : "/"} fullWidth>
            {session ? t("notFound.goToDashboard") : t("notFound.goToHome")}
          </Button>
        </Stack>
      </Paper>
    </Center>
  );
}
