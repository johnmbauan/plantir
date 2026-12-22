import { Anchor, Button, Skeleton, Text, Title } from "@mantine/core";
import { IconChevronLeft } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import ExpeditionJournal from "@/components/Garden/ExpeditionJournal";
import { useGardenState } from "@/components/Garden/useGardenState";
import { useSanctuaryState } from "@/components/Garden/useSanctuaryState";
import { GARDEN_PATH } from "@/constants/routes";
import "./GardenJournalPage.css";

/** Shows the journal on its own page, with a way back to the Garden. */
export default function GardenJournalPage() {
  const { t } = useTranslation();
  const garden = useGardenState();
  const sanctuary = useSanctuaryState();

  return (
    <div className="garden-journal-page">
      <Anchor component={Link} to={GARDEN_PATH} className="garden-journal-page__back">
        <IconChevronLeft size={16} aria-hidden />
        {t("garden.journal.backToGarden")}
      </Anchor>
      <Title order={2} className="garden-journal-page__title">{t("garden.journal.title")}</Title>

      {sanctuary.state ? (
        <ExpeditionJournal
          expeditions={sanctuary.state.expeditions}
          discoveries={sanctuary.state.discoveries}
          earned={garden.earned}
        />
      ) : sanctuary.loading ? (
        <Skeleton height={360} radius="md" data-testid="journal-loading" />
      ) : (
        <div>
          <Text>{t("garden.journal.loadFailed")}</Text>
          <Button variant="default" mt="sm" onClick={() => void sanctuary.refresh()}>
            {t("garden.journal.tryAgain")}
          </Button>
        </div>
      )}
    </div>
  );
}
