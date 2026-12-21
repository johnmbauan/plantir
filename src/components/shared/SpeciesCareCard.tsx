import { Accordion, Button, Group, Image, Paper, SimpleGrid, Skeleton, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import FilterChip from "@/components/shared/FilterChip";
import IconLeaf from "@/components/icons/IconLeaf";
import { capitalizeFirstLetter } from "@/utils/text";
import { useSpeciesCareTranslation } from "@/components/shared/useSpeciesCareTranslation";

export interface SpeciesCareFields {
  displayName?: string | null;
  scientificName?: string | null;
  sourceSpeciesId?: string;
  imageUrl?: string | null;
  minSoilMoisture?: number | null;
  maxSoilMoisture?: number | null;
  minTemperatureCelsius?: number | null;
  maxTemperatureCelsius?: number | null;
  soil?: string | null;
  sunlight?: string | null;
  watering?: string | null;
  fertilization?: string | null;
  pruning?: string | null;
}

interface SpeciesCareCardProps {
  species: SpeciesCareFields;
  showImage?: boolean;
  onClear?: () => void;
}

export function SpeciesCareCard({ species, showImage = false, onClear }: SpeciesCareCardProps) {
  const { t } = useTranslation();
  const { care, isTranslating: translating } = useSpeciesCareTranslation({
    soil: species.soil ?? null,
    sunlight: species.sunlight ?? null,
    watering: species.watering ?? null,
    fertilization: species.fertilization ?? null,
    pruning: species.pruning ?? null,
    sourceSpeciesId: species.sourceSpeciesId,
  });

  const scientificName = species.scientificName?.trim() ?? null;
  const primaryName = species.displayName ?? scientificName ?? species.sourceSpeciesId ?? "";
  const showScientificName = scientificName != null && scientificName.toLowerCase() !== primaryName.toLowerCase();

  return (
    <Paper withBorder p="sm" radius="md" style={{ borderColor: "var(--line)" }}>
      <Stack gap="sm">
        <Group justify="space-between" align="start">
          <Stack gap={2}>
            <Text className="card-title">{capitalizeFirstLetter(primaryName)}</Text>
            {showScientificName && (
              <Text size="xs" c="dimmed">{t("species.scientificName", { name: scientificName })}</Text>
            )}
          </Stack>
          <FilterChip
            variant="healthy"
            icon={<IconLeaf size={13} />}
            label={t("species.careGuidanceBadge")}
          />
        </Group>

        {showImage && species.imageUrl && (
          <Image
            src={species.imageUrl}
            alt={species.displayName ?? species.scientificName ?? t("species.speciesImageAlt")}
            radius="sm"
            h={160}
            w={160}
            fit="cover"
          />
        )}

        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="xs">
          <Paper withBorder radius="sm" p="xs">
            <Text size="xs" c="dimmed">{t("species.recommendedSoilMoisture")}</Text>
            <Text size="sm" fw={600}>
              {species.minSoilMoisture ?? "?"}% - {species.maxSoilMoisture ?? "?"}%
            </Text>
          </Paper>
          <Paper withBorder radius="sm" p="xs">
            <Text size="xs" c="dimmed">{t("species.recommendedTemperature")}</Text>
            <Text size="sm" fw={600}>
              {species.minTemperatureCelsius ?? "?"}°C - {species.maxTemperatureCelsius ?? "?"}°C
            </Text>
          </Paper>
        </SimpleGrid>

        <Accordion variant="contained" radius="sm">
          <Accordion.Item value="care-guidance">
            <Accordion.Control>{t("species.viewCareGuidance")}</Accordion.Control>
            <Accordion.Panel>
              <div style={{ maxHeight: 220, overflowY: "auto" }}>
                {translating ? (
                  <Stack gap={6}>
                    <Text size="sm" c="dimmed">{t("species.translationLoading")}</Text>
                    <Skeleton height={12} radius="sm" />
                    <Skeleton height={12} radius="sm" width="80%" />
                    <Skeleton height={12} radius="sm" width="90%" />
                  </Stack>
                ) : (
                  <Stack gap={6}>
                    {care.soil && (
                      <Text size="sm"><Text span fw={600}>{t("species.soil")}</Text> {care.soil}</Text>
                    )}
                    {care.sunlight && (
                      <Text size="sm"><Text span fw={600}>{t("species.sunlight")}</Text> {care.sunlight}</Text>
                    )}
                    {care.watering && (
                      <Text size="sm"><Text span fw={600}>{t("species.watering")}</Text> {care.watering}</Text>
                    )}
                    {care.fertilization && (
                      <Text size="sm"><Text span fw={600}>{t("species.fertilization")}</Text> {care.fertilization}</Text>
                    )}
                    {care.pruning && (
                      <Text size="sm"><Text span fw={600}>{t("species.pruning")}</Text> {care.pruning}</Text>
                    )}
                  </Stack>
                )}
              </div>
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion>

        {onClear && (
          <Group gap="sm">
            <Button size="xs" variant="default" onClick={onClear}>
              {t("species.clearSpecies")}
            </Button>
          </Group>
        )}
      </Stack>
    </Paper>
  );
}
