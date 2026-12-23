import type { HistoryRange, MeasurementPoint } from "@/types";
import { MOISTURE_HISTORY_DAYS } from "@/services/plantService";
import { formatDateAndTime, formatDayMonth } from "@/i18n/dateLocale";
import { MS_PER_DAY } from "@/utils/time";

/** Holds how many days each range of the moisture chart shows. The longest shows all the history the page loads. */
export const HISTORY_RANGE_DAYS: Record<HistoryRange, number> = {
  "7d": 7,
  "14d": 14,
  "30d": 30,
  "90d": MOISTURE_HISTORY_DAYS,
};

/** Holds the time a chart shows, from start to end, in milliseconds since 1970. */
export interface ChartTimeSpan {
  start: number;
  end: number;
}

/** Works out the time span of a range that ends now. */
export function getRangeTimeSpan(range: HistoryRange, now: number): ChartTimeSpan {
  return { start: now - HISTORY_RANGE_DAYS[range] * MS_PER_DAY, end: now };
}

/** Keeps the readings and times that fall inside a time span. */
export function getPointsInSpan<Item extends { createdAt: string }>(items: Item[], span: ChartTimeSpan): Item[] {
  return items.filter((item) => {
    const time = new Date(item.createdAt).getTime();
    return time >= span.start && time <= span.end;
  });
}

/** Works out how far across the chart a moment is, from 0 at the start of the span to 100 at its end. */
export function getChartLeftPercent(isoTime: string, span: ChartTimeSpan): number {
  const fraction = (new Date(isoTime).getTime() - span.start) / (span.end - span.start);
  return Math.min(100, Math.max(0, fraction * 100));
}

/** Works out how far down the chart a moisture value is: 0 at 100% moisture, 100 at 0%. */
export function getChartTopPercent(moisturePercent: number): number {
  return 100 - Math.min(100, Math.max(0, moisturePercent));
}

/** Picks the moments for the dates under the chart: the start, the end, and evenly spaced ones between. */
export function getDateTicks(span: ChartTimeSpan, count: number): number[] {
  return Array.from({ length: count }, (_, index) => span.start + ((span.end - span.start) * index) / (count - 1));
}

/** Finds the reading closest to a place across the chart, given from 0 at the left to 1 at the right. */
export function findNearestPointIndex(points: MeasurementPoint[], span: ChartTimeSpan, fraction: number): number {
  const target = span.start + fraction * (span.end - span.start);
  let nearestIndex = 0;
  let nearestDistance = Infinity;
  points.forEach((point, index) => {
    const distance = Math.abs(new Date(point.createdAt).getTime() - target);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestIndex = index;
    }
  });
  return nearestIndex;
}

/** Formats a moment as a short date for under the chart, such as "7 Dec". */
export function formatAxisDate(time: string | number, language = "en"): string {
  return formatDayMonth(time, language);
}

/** Formats the time of a reading for the chart's tooltip, such as "7 Dec, 14:00". */
export function formatHoverDate(isoTime: string, language = "en"): string {
  return formatDateAndTime(
    isoTime,
    language,
    { month: "short", day: "numeric" },
    { hour: "numeric", minute: "2-digit", hour12: false },
  );
}
