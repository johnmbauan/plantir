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
} from "@/pages/plant/historyChartUtils";
import "./HistoryChart.css";

/** The lowest point, in percent from the top of the chart, where the label of the latest reading still fits under it. */
const LOWEST_TOP_FOR_LABEL_BELOW = 85;
/** The lowest value of an alert line whose label still fits under the line. A lower line gets its label above it. */
const LOWEST_ALERT_VALUE_WITH_LABEL_BELOW = 15;
/** The highest point, in percent from the top of the chart, where the tooltip still fits above a reading. */
const HIGHEST_TOP_WITH_TOOLTIP_BELOW = 25;

/** Holds a dashed line across the chart, such as the moisture to water under, and the text that names it. */
export interface ChartAlertLine {
  value: number;
  label: string;
}

/** Holds a band of good values across the chart, such as the moisture that suits a species, and the text that names it. */
export interface ChartGoodRange {
  min: number;
  max: number;
  label: string;
}

interface HistoryChartProps {
  /** The readings to draw, in percent, oldest first. */
  points: MeasurementPoint[];
  span: ChartTimeSpan;
  /**
   * Picks the look of the chart:
   * - "moisture": tall, with a green line.
   * - "battery": shorter, with a quiet line and a terracotta alert line.
   */
  variant: "moisture" | "battery";
  /** Describes the chart for screen readers, given the latest reading. */
  getAriaLabel: (latestPercent: number) => string;
  /** The line the readings should stay above, or null when there is none. */
  alertLine: ChartAlertLine | null;
  /** The band of good values, or null when it is unknown. */
  goodRange?: ChartGoodRange | null;
  /** When the plant was watered, inside the span. */
  wateringTimes?: string[];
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
 * Draws readings in percent over time on a fixed 0 to 100% scale, so a small change looks small.
 * It can add a line to stay above, a band of good values and when the plant was watered.
 * Hovering shows the nearest reading.
 */
export default function HistoryChart({
  points,
  span,
  variant,
  getAriaLabel,
  alertLine,
  goodRange = null,
  wateringTimes = [],
}: HistoryChartProps) {
  const { t, i18n } = useTranslation();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (points.length === 0) {
    return <p className="history-chart__empty">{t("plantPage.noReadingsInRange")}</p>;
  }

  const latest = points[points.length - 1];
  const getLeft = (isoTime: string) => getChartLeftPercent(isoTime, span);
  const linePoints = points.map((point) => `${getLeft(point.createdAt)},${getChartTopPercent(point.value)}`).join(" ");
  const alertTop = alertLine == null ? null : getChartTopPercent(alertLine.value);
  const latestLeft = getLeft(latest.createdAt);
  const latestTop = getChartTopPercent(latest.value);
  const hovered = hoveredIndex == null ? null : points[hoveredIndex];
  const hoveredTop = hovered == null ? 0 : getChartTopPercent(hovered.value);

  function showNearestReading(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    setHoveredIndex(findNearestPointIndex(points, span, fraction));
  }

  return (
    <div className={`history-chart history-chart--${variant}`} data-testid="history-chart">
      <div className="history-chart__scale" aria-hidden="true">
        {SCALE_STEPS.map((step) => (
          <span key={step} style={{ top: `${100 - step}%` }}>{step}%</span>
        ))}
      </div>

      <div
        className="history-chart__plot"
        data-testid="history-chart-plot"
        onPointerMove={showNearestReading}
        onPointerLeave={() => setHoveredIndex(null)}
      >
        <svg
          className="history-chart__drawing"
          role="img"
          aria-label={getAriaLabel(Math.round(latest.value))}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          {goodRange && (
            <rect
              className="history-chart__good-range"
              data-testid="history-chart-good-range"
              x={0}
              y={getChartTopPercent(goodRange.max)}
              width={100}
              height={getChartTopPercent(goodRange.min) - getChartTopPercent(goodRange.max)}
            />
          )}
          <path className="history-chart__grid" d="M0 0H100M0 25H100M0 50H100M0 75H100M0 100H100" />
          {wateringTimes.map((time) => (
            <line key={time} className="history-chart__watering-line" data-testid="history-chart-watering-line" x1={getLeft(time)} x2={getLeft(time)} y1={0} y2={100} />
          ))}
          {alertTop != null && (
            <line className="history-chart__alert-line" data-testid="history-chart-alert-line" x1={0} x2={100} y1={alertTop} y2={alertTop} />
          )}
          <polyline className="history-chart__line" data-testid="history-chart-line" points={linePoints} />
        </svg>

        <div className="history-chart__labels" aria-hidden="true">
          {goodRange && (
            <span className="history-chart__good-range-label" style={{ top: `calc(${getChartTopPercent(goodRange.max)}% + 4px)` }}>
              {goodRange.label}
            </span>
          )}
          {alertLine && alertTop != null && (
            <span
              className="history-chart__alert-label"
              style={{
                // A line near the bottom gets its label above it, so the label stays inside the chart.
                top: alertLine.value < LOWEST_ALERT_VALUE_WITH_LABEL_BELOW ? `calc(${alertTop}% - 22px)` : `calc(${alertTop}% + 4px)`,
              }}
            >
              {alertLine.label}
            </span>
          )}
          {wateringTimes.map((time) => (
            <span key={time} className="history-chart__watering-mark" style={{ left: `${getLeft(time)}%` }}>
              <IconDroplet size={12} />
            </span>
          ))}
          <span className="history-chart__dot" style={{ left: `${latestLeft}%`, top: `${latestTop}%` }} />
          <span
            className="history-chart__now-label"
            style={{
              left: `${latestLeft}%`,
              // The label goes under the latest reading, away from the alert line above it, unless it would leave the chart.
              top: latestTop > LOWEST_TOP_FOR_LABEL_BELOW ? `calc(${latestTop}% - 32px)` : `calc(${latestTop}% + 10px)`,
            }}
          >
            {t("plantPage.now", { percent: Math.round(latest.value) })}
          </span>
          {hovered && (
            <>
              <span
                className="history-chart__dot history-chart__dot--hovered"
                style={{ left: `${getLeft(hovered.createdAt)}%`, top: `${hoveredTop}%` }}
              />
              <span
                className="history-chart__tooltip"
                style={{
                  left: `${getLeft(hovered.createdAt)}%`,
                  // A reading near the top gets the tooltip under it, so the tooltip stays inside the chart.
                  top: hoveredTop < HIGHEST_TOP_WITH_TOOLTIP_BELOW ? `calc(${hoveredTop}% + 14px)` : `calc(${hoveredTop}% - 40px)`,
                  transform: getEdgeAwareShift(getLeft(hovered.createdAt)),
                }}
              >
                {t("plantPage.tooltip", {
                  percent: Math.round(hovered.value),
                  time: formatHoverDate(hovered.createdAt, i18n.language),
                })}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="history-chart__dates" aria-hidden="true">
        {getDateTicks(span, DATE_TICK_COUNT).map((tick, index) => (
          <span
            key={tick}
            className={index % 2 === 1 ? "history-chart__date history-chart__date--minor" : "history-chart__date"}
            style={{ left: `${(index / (DATE_TICK_COUNT - 1)) * 100}%`, transform: getEdgeAwareShift((index / (DATE_TICK_COUNT - 1)) * 100) }}
          >
            {formatAxisDate(tick, i18n.language)}
          </span>
        ))}
      </div>

      {wateringTimes.length > 0 && (
        <p className="history-chart__legend">
          <span className="history-chart__watering-mark history-chart__watering-mark--legend" aria-hidden="true">
            <IconDroplet size={12} />
          </span>
          {t("plantPage.watered")}
        </p>
      )}
    </div>
  );
}
