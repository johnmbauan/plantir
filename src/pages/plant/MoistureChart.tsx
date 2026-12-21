import { useState, type PointerEvent } from "react";
import { IconDroplet } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { MeasurementPoint } from "@/types";
import {
  findNearestPointIndex,
  formatAxisDate,
  formatHoverDate,
  getChartLeftPercent,
  getChartTopPercent,
  getDateTicks,
  type ChartTimeSpan,
} from "@/pages/plant/moistureChartUtils";
import "./MoistureChart.css";

/** The lowest point, in percent from the top of the chart, where the label of the latest reading still fits under it. */
const LOWEST_TOP_FOR_LABEL_BELOW = 85;

/** Holds the moisture range that suits a species, and the species name to show with it. */
export interface SpeciesMoistureRange {
  speciesName: string;
  min: number;
  max: number;
}

interface MoistureChartProps {
  /** The readings to draw, oldest first, already corrected for the pot height. */
  points: MeasurementPoint[];
  span: ChartTimeSpan;
  days: number;
  /** The moisture under which the plant needs water, or null when it has none. */
  threshold: number | null;
  /** The range that suits the species, or null when the species or its range is unknown. */
  speciesRange: SpeciesMoistureRange | null;
  /** When the plant was watered, inside the span. */
  wateringTimes: string[];
}

const SCALE_STEPS = [100, 75, 50, 25, 0];
const DATE_TICK_COUNT = 5;

/** Places a label next to a point without letting it leave the chart at the edges. */
function getEdgeAwareShift(leftPercent: number): string {
  if (leftPercent < 15) return "translateX(0)";
  if (leftPercent > 85) return "translateX(-100%)";
  return "translateX(-50%)";
}

/**
 * Draws the moisture of a plant over time on a fixed 0 to 100% scale, with the line it should be watered
 * under, the range that suits its species, and when it was watered. Hovering shows the nearest reading.
 */
export default function MoistureChart({ points, span, days, threshold, speciesRange, wateringTimes }: MoistureChartProps) {
  const { t, i18n } = useTranslation();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (points.length === 0) {
    return <p className="moisture-chart__empty">{t("plantPage.noReadingsInRange")}</p>;
  }

  const latest = points[points.length - 1];
  const getLeft = (isoTime: string) => getChartLeftPercent(isoTime, span);
  const linePoints = points.map((point) => `${getLeft(point.createdAt)},${getChartTopPercent(point.value)}`).join(" ");
  const thresholdTop = threshold == null ? null : getChartTopPercent(threshold);
  const latestLeft = getLeft(latest.createdAt);
  const latestTop = getChartTopPercent(latest.value);
  const hovered = hoveredIndex == null ? null : points[hoveredIndex];

  function showNearestReading(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    setHoveredIndex(findNearestPointIndex(points, span, fraction));
  }

  return (
    <div className="moisture-chart">
      <div className="moisture-chart__scale" aria-hidden="true">
        {SCALE_STEPS.map((step) => (
          <span key={step} style={{ top: `${100 - step}%` }}>{step}%</span>
        ))}
      </div>

      <div
        className="moisture-chart__plot"
        data-testid="moisture-plot"
        onPointerMove={showNearestReading}
        onPointerLeave={() => setHoveredIndex(null)}
      >
        <svg
          className="moisture-chart__drawing"
          role="img"
          aria-label={
            threshold == null
              ? t("plantPage.chartAriaWithoutLine", { days, moisture: Math.round(latest.value) })
              : t("plantPage.chartAria", { days, moisture: Math.round(latest.value), threshold })
          }
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          {speciesRange && (
            <rect
              className="moisture-chart__species-range"
              data-testid="moisture-species-range"
              x={0}
              y={getChartTopPercent(speciesRange.max)}
              width={100}
              height={getChartTopPercent(speciesRange.min) - getChartTopPercent(speciesRange.max)}
            />
          )}
          <path className="moisture-chart__grid" d="M0 0H100M0 25H100M0 50H100M0 75H100M0 100H100" />
          {wateringTimes.map((time) => (
            <line key={time} className="moisture-chart__watering-line" data-testid="moisture-watering-line" x1={getLeft(time)} x2={getLeft(time)} y1={0} y2={100} />
          ))}
          {thresholdTop != null && (
            <line className="moisture-chart__threshold" data-testid="moisture-threshold" x1={0} x2={100} y1={thresholdTop} y2={thresholdTop} />
          )}
          <polyline className="moisture-chart__line" data-testid="moisture-line" points={linePoints} />
        </svg>

        <div className="moisture-chart__labels" aria-hidden="true">
          {speciesRange && (
            <span className="moisture-chart__species-label" style={{ top: `calc(${getChartTopPercent(speciesRange.max)}% + 4px)` }}>
              {t("plantPage.goodRange", { species: speciesRange.speciesName, min: speciesRange.min, max: speciesRange.max })}
            </span>
          )}
          {thresholdTop != null && (
            <span className="moisture-chart__threshold-label" style={{ top: `calc(${thresholdTop}% + 4px)` }}>
              {t("plantPage.waterBelow", { threshold })}
            </span>
          )}
          {wateringTimes.map((time) => (
            <span key={time} className="moisture-chart__watering-mark" style={{ left: `${getLeft(time)}%` }}>
              <IconDroplet size={12} />
            </span>
          ))}
          <span className="moisture-chart__dot" style={{ left: `${latestLeft}%`, top: `${latestTop}%` }} />
          <span
            className="moisture-chart__now-label"
            style={{
              left: `${latestLeft}%`,
              // The label goes under the latest reading, away from the alert line above it, unless it would leave the chart.
              top: latestTop > LOWEST_TOP_FOR_LABEL_BELOW ? `calc(${latestTop}% - 32px)` : `calc(${latestTop}% + 10px)`,
            }}
          >
            {t("plantPage.now", { moisture: Math.round(latest.value) })}
          </span>
          {hovered && (
            <>
              <span
                className="moisture-chart__dot moisture-chart__dot--hovered"
                style={{ left: `${getLeft(hovered.createdAt)}%`, top: `${getChartTopPercent(hovered.value)}%` }}
              />
              <span
                className="moisture-chart__tooltip"
                style={{
                  left: `${getLeft(hovered.createdAt)}%`,
                  top: `calc(${getChartTopPercent(hovered.value)}% - 40px)`,
                  transform: getEdgeAwareShift(getLeft(hovered.createdAt)),
                }}
              >
                {t("plantPage.tooltip", {
                  moisture: Math.round(hovered.value),
                  time: formatHoverDate(hovered.createdAt, i18n.language),
                })}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="moisture-chart__dates" aria-hidden="true">
        {getDateTicks(span, DATE_TICK_COUNT).map((tick, index) => (
          <span
            key={tick}
            className={index % 2 === 1 ? "moisture-chart__date moisture-chart__date--minor" : "moisture-chart__date"}
            style={{ left: `${(index / (DATE_TICK_COUNT - 1)) * 100}%`, transform: getEdgeAwareShift((index / (DATE_TICK_COUNT - 1)) * 100) }}
          >
            {formatAxisDate(tick, i18n.language)}
          </span>
        ))}
      </div>

      {wateringTimes.length > 0 && (
        <p className="moisture-chart__legend">
          <span className="moisture-chart__watering-mark moisture-chart__watering-mark--legend" aria-hidden="true">
            <IconDroplet size={12} />
          </span>
          {t("plantPage.watered")}
        </p>
      )}
    </div>
  );
}
