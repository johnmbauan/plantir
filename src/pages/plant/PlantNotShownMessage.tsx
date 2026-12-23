import { Anchor, Button, Stack, Text } from "@mantine/core";
import { IconChevronLeft } from "@tabler/icons-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { PLANTS_PATH } from "@/constants/routes";

/** Links back to the page the person came from, such as the list of plants. */
export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Anchor component={Link} to={to} className="plant-page__back">
      <IconChevronLeft size={16} aria-hidden />
      {label}
    </Anchor>
  );
}

/** Holds why a plant cannot be shown: its load failed (and can be tried again), or it is not in the list. */
type PlantNotShownMessageProps = { reason: "loadFailed"; onRetry: () => void } | { reason: "notFound" };

const MESSAGE_KEYS_BY_REASON = {
  loadFailed: { title: "plantPage.loadFailedTitle", description: "plantPage.loadFailedDescription" },
  notFound: { title: "plantPage.notFoundTitle", description: "plantPage.notFoundDescription" },
} as const;

/**
 * Shows, in place of a plant, why it cannot be shown and what to do next:
 * try again after a failed load, or go to the list of plants when the plant is not there.
 */
export default function PlantNotShownMessage(props: PlantNotShownMessageProps) {
  const { t } = useTranslation();
  const messageKeys = MESSAGE_KEYS_BY_REASON[props.reason];

  return (
    <div className="plant-page">
      <BackLink to={PLANTS_PATH} label={t("plantPage.backToPlants")} />
      <Stack align="flex-start" gap={6} mt="lg">
        <h1 className="plant-page__page-title">{t(messageKeys.title)}</h1>
        <Text>{t(messageKeys.description)}</Text>
        {props.reason === "loadFailed" ? (
          <Button variant="default" onClick={props.onRetry}>{t("dashboard.loadFailed.retry")}</Button>
        ) : (
          <Button component={Link} to={PLANTS_PATH} variant="default">{t("notFound.goToPlants")}</Button>
        )}
      </Stack>
    </div>
  );
}
