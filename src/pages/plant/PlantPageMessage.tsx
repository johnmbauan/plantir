import type { ReactNode } from "react";
import { Anchor, Stack, Text } from "@mantine/core";
import { IconChevronLeft } from "@tabler/icons-react";
import { Link } from "react-router-dom";

/** Links back to the page the person came from, such as the list of plants. */
export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Anchor component={Link} to={to} className="plant-page__back">
      <IconChevronLeft size={16} aria-hidden />
      {label}
    </Anchor>
  );
}

interface PlantPageMessageProps {
  backLink: ReactNode;
  title: string;
  description: string;
  action: ReactNode;
}

/** Shows a message in place of a plant that could not be shown, with a title, a few words and what to do next. */
export default function PlantPageMessage({ backLink, title, description, action }: PlantPageMessageProps) {
  return (
    <div className="plant-page">
      {backLink}
      <Stack align="flex-start" gap={6} mt="lg">
        <h1 className="plant-page__page-title">{title}</h1>
        <Text>{description}</Text>
        {action}
      </Stack>
    </div>
  );
}
