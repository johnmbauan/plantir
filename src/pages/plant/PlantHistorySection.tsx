import { useMemo, useState } from "react";
import { Button, SegmentedControl, Skeleton, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { PlantOverview, HistoryRange } from "@/types";
import { recordClientEventAndToastUnlocks } from "@/services/achievementService";
import { BATTERY_RECHARGE_THRESHOLD, getEffectiveHumidity } from "@domain/plantHealth";
import { getSpeciesName } from "@/utils/plantDisplay";
import { formatTimeAgo } from "@/utils/time";
import { findWateringTimes, getAverageDaysBetweenWaterings } from "./watering";
import HistoryChart, { type ChartAlertLine, type ChartGoodRange } from "@/pages/plant/HistoryChart";
import { HISTORY_RANGE_DAYS, getPointsInSpan, getRangeTimeSpan } from "@/pages/plant/historyChartUtils";
import { usePlantHistory } from "@/pages/plant/usePlantHistory";
import type { Translate } from "@/i18n/translate";

/** Lists the spans of days the charts can show, with the keys of their names. */
const RANGE_OPTIONS: Array<{ value: HistoryRange; labelKey: string }> = [
  { value: "7d", labelKey: "plantDetail.range7d" },
  { value: "14d", labelKey: "plantDetail.range14d" },
  { value: "30d", labelKey: "plantDetail.range30d" },
  { value: "90d", labelKey: "plantDetail.range90d" },
];

/** Finds the moisture range that suits the plant's species, when both ends are known, and names it. */
function getSpeciesMoistureRange(plant: PlantOverview, t: Translate): ChartGoodRange | null {
  const min = plant.species?.minSoilMoisture;
  const max = plant.species?.maxSoilMoisture;
  const species = getSpeciesName(plant);
  if (min == null || max == null || !species) return null;
  return { min, max, label: t("plantPage.goodRange", { species, min, max }) };
}

/** Says how often the plant is watered and when it was last watered, from the waterings of the last 90 days. */
function getWateringSummary(wateringTimes: string[], t: Translate): string {
  if (wateringTimes.length === 0) return t("plantPage.noWateringSeen");
  const lastWatered = t("plantPage.lastWatered", { time: formatTimeAgo(wateringTimes[wateringTimes.length - 1], t) });
  const averageDays = getAverageDaysBetweenWaterings(wateringTimes);
  if (averageDays == null) return lastWatered;
  return `${t("plantPage.wateredEvery", { count: Math.max(1, Math.round(averageDays)) })} ${lastWatered}`;
}

/** Shows the moisture and the sensor battery of a plant over 7 to 90 days, and how often the plant is watered. */
export default function PlantHistorySection({ plant }: { plant: PlantOverview }) {
  const { t } = useTranslation();
  const [range, setRange] = useState<HistoryRange>("14d");
  const history = usePlantHistory(plant.id, plant.lastMeasuredAt);
  const days = HISTORY_RANGE_DAYS[range];

  const wateringTimes = useMemo(() => findWateringTimes(history.moisturePoints), [history.moisturePoints]);
  const span = useMemo(() => getRangeTimeSpan(range, history.loadedAt), [range, history.loadedAt]);
  const moisturePointsInSpan = useMemo(
    () =>
      getPointsInSpan(history.moisturePoints, span).map((point) => ({
        ...point,
        value: getEffectiveHumidity(point.value, plant.potDepthClass),
      })),
    [history.moisturePoints, span, plant.potDepthClass],
  );
  const batteryPointsInSpan = useMemo(() => getPointsInSpan(history.batteryPoints, span), [history.batteryPoints, span]);
  const wateringTimesInSpan = getPointsInSpan(wateringTimes.map((time) => ({ createdAt: time })), span).map(
    (watering) => watering.createdAt,
  );

  const threshold = plant.minHumidityThreshold;
  const wateringLine: ChartAlertLine | null =
    threshold == null ? null : { value: threshold, label: t("plantPage.waterBelow", { threshold }) };
  const rechargeLine: ChartAlertLine = {
    value: BATTERY_RECHARGE_THRESHOLD,
    label: t("plantPage.chargeBelow", { threshold: BATTERY_RECHARGE_THRESHOLD }),
  };

  function changeRange(value: string) {
    const nextRange = value as HistoryRange;
    setRange(nextRange);
    if (nextRange !== "30d") return;
    void recordClientEventAndToastUnlocks("viewed_30d_history");
  }

  return (
    <section className="plant-page__card" aria-labelledby="plant-moisture-title">
      <div className="plant-page__card-header">
        <h2 id="plant-moisture-title" className="section-title plant-page__card-title">{t("plantPage.moistureTitle")}</h2>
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
          <HistoryChart
            variant="moisture"
            points={moisturePointsInSpan}
            span={span}
            getAriaLabel={(moisture) =>
              threshold == null
                ? t("plantPage.chartAriaWithoutLine", { days, moisture })
                : t("plantPage.chartAria", { days, moisture, threshold })
            }
            alertLine={wateringLine}
            goodRange={getSpeciesMoistureRange(plant, t)}
            wateringTimes={wateringTimesInSpan}
          />
          <Text mt="md">{getWateringSummary(wateringTimes, t)}</Text>

          <h3 className="plant-page__history-subtitle">{t("plantPage.batteryTitle")}</h3>
          <HistoryChart
            variant="battery"
            points={batteryPointsInSpan}
            span={span}
            getAriaLabel={(battery) =>
              t("plantPage.batteryChartAria", { days, battery, threshold: BATTERY_RECHARGE_THRESHOLD })
            }
            alertLine={rechargeLine}
          />
        </>
      )}
    </section>
  );
}
