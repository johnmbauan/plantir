import { useMemo, useState } from "react";
import { Button, SegmentedControl, Skeleton, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { EnrichedPlant, HistoryRange } from "@/types";
import { recordClientEvent, showUnlockToasts } from "@/services/achievementService";
import { getEffectiveHumidity } from "@/utils/effectiveHumidity";
import { speciesLabel } from "@/utils/plantDisplay";
import { relativeTime } from "@/utils/time";
import { findWateringTimes, getAverageDaysBetweenWaterings } from "@/utils/watering";
import MoistureChart, { type SpeciesMoistureRange } from "@/pages/plant/MoistureChart";
import { HISTORY_RANGE_DAYS, getPointsInSpan, getRangeTimeSpan } from "@/pages/plant/moistureChartUtils";
import { usePlantMoistureHistory } from "@/pages/plant/usePlantMoistureHistory";

type Translate = ReturnType<typeof useTranslation>["t"];

/** Lists the spans of days the chart can show, with the keys of their names. */
const RANGE_OPTIONS: Array<{ value: HistoryRange; labelKey: string }> = [
  { value: "7d", labelKey: "plantDetail.range7d" },
  { value: "14d", labelKey: "plantDetail.range14d" },
  { value: "30d", labelKey: "plantDetail.range30d" },
  { value: "90d", labelKey: "plantDetail.range90d" },
];

/** Finds the moisture range that suits the plant's species, when both ends are known. */
function getSpeciesMoistureRange(plant: EnrichedPlant): SpeciesMoistureRange | null {
  const min = plant.species?.minSoilMoisture;
  const max = plant.species?.maxSoilMoisture;
  const speciesName = speciesLabel(plant);
  if (min == null || max == null || !speciesName) return null;
  return { speciesName, min, max };
}

/** Says how often the plant is watered and when it was last watered, from the waterings of the last 90 days. */
function getWateringSummary(wateringTimes: string[], t: Translate): string {
  if (wateringTimes.length === 0) return t("plantPage.noWateringSeen");
  const lastWatered = t("plantPage.lastWatered", { time: relativeTime(wateringTimes[wateringTimes.length - 1], t) });
  const averageDays = getAverageDaysBetweenWaterings(wateringTimes);
  if (averageDays == null) return lastWatered;
  return `${t("plantPage.wateredEvery", { count: Math.max(1, Math.round(averageDays)) })} ${lastWatered}`;
}

/** Shows the moisture of a plant over 7 to 90 days, and how often it is watered. */
export default function PlantMoistureSection({ plant }: { plant: EnrichedPlant }) {
  const { t } = useTranslation();
  const [range, setRange] = useState<HistoryRange>("14d");
  const history = usePlantMoistureHistory(plant.id, plant.lastMeasuredAt);

  const wateringTimes = useMemo(() => findWateringTimes(history.points), [history.points]);
  const span = useMemo(() => getRangeTimeSpan(range, history.loadedAt), [range, history.loadedAt]);
  const pointsInSpan = useMemo(
    () =>
      getPointsInSpan(history.points, span).map((point) => ({
        ...point,
        value: getEffectiveHumidity(point.value, plant.potDepthClass),
      })),
    [history.points, span, plant.potDepthClass],
  );
  const wateringTimesInSpan = getPointsInSpan(wateringTimes.map((time) => ({ createdAt: time })), span).map(
    (watering) => watering.createdAt,
  );

  function changeRange(value: string) {
    const nextRange = value as HistoryRange;
    setRange(nextRange);
    if (nextRange !== "30d") return;
    void recordClientEvent("viewed_30d_history")
      .then((newly) => showUnlockToasts(newly, t))
      .catch((error) => console.error("History achievement event failed:", error));
  }

  return (
    <section className="plant-page__card" aria-labelledby="plant-moisture-title">
      <div className="plant-page__card-header">
        <h2 id="plant-moisture-title" className="plant-page__card-title">{t("plantPage.moistureTitle")}</h2>
        <SegmentedControl
          aria-label={t("plantPage.rangeLabel")}
          value={range}
          onChange={changeRange}
          className="plant-page__range"
          data={RANGE_OPTIONS.map(({ value, labelKey }) => ({
            value,
            // Phones show the short name, such as "7 d"; screen readers always get the full one.
            label: (
              <>
                <span className="plant-page__range-full">{t(labelKey)}</span>
                <span className="plant-page__range-short" aria-hidden="true">
                  {t("plantPage.rangeShort", { count: HISTORY_RANGE_DAYS[value] })}
                </span>
              </>
            ),
          }))}
        />
      </div>

      {history.loadState === "loading" && <Skeleton h={260} mt={20} radius="md" />}
      {history.loadState === "failed" && (
        <div className="plant-page__history-failed">
          <Text>{t("plantPage.historyLoadFailed")}</Text>
          <Button variant="default" onClick={history.retry}>{t("dashboard.loadFailed.retry")}</Button>
        </div>
      )}
      {history.loadState === "ready" && (
        <>
          <MoistureChart
            points={pointsInSpan}
            span={span}
            days={HISTORY_RANGE_DAYS[range]}
            threshold={plant.threshold}
            speciesRange={getSpeciesMoistureRange(plant)}
            wateringTimes={wateringTimesInSpan}
          />
          <Text mt="md">{getWateringSummary(wateringTimes, t)}</Text>
        </>
      )}
    </section>
  );
}
