import { useId, type CSSProperties } from "react";
import type { FoliageShape } from "@/constants/foliage";
import type { PotDepthClass } from "@/constants/potDepth";
import PotFoliage from "./PotFoliage";
import { getMoistureY, getPotGeometry, getSoilHalfWidth, RIM_OVERHANG, type PotGeometry } from "./potGeometry";
import "./PotDrawing.css";

/** Where the grains of soil are, as shares of the soil's width and height. */
const SOIL_GRAINS = [
  [-0.7, 0.14],
  [0.1, 0.24],
  [-0.35, 0.4],
  [0.7, 0.46],
  [-0.05, 0.6],
  [0.4, 0.74],
  [-0.5, 0.82],
] as const;

const PROBE_LENGTH = 30;

interface PotDrawingProps {
  shape: FoliageShape;
  potDepthClass: PotDepthClass | null;
  /** How full the pot is, or null when that is not known. The soil is grey then. */
  moisture: number | null;
  /** How full the pot was when it was last on screen. The water rises or falls from there. */
  previousMoisture?: number | null;
  /** The moisture at which the plant needs water. It is drawn as a dashed line. */
  threshold?: number | null;
  hasSensor?: boolean;
  /** Fades the drawing, for a plant whose sensor went silent. */
  faded?: boolean;
}

function getSoilPath(geometry: PotGeometry): string {
  const { soilTop, soilBottom } = geometry;
  const top = getSoilHalfWidth(geometry, soilTop);
  const bottom = getSoilHalfWidth(geometry, soilBottom);
  return `M${-top} ${soilTop}H${top}L${bottom} ${soilBottom}H${-bottom}Z`;
}

function Pot({ geometry }: { geometry: PotGeometry }) {
  const { rimHalfWidth, baseHalfWidth, potHeight } = geometry;
  const rim = rimHalfWidth + RIM_OVERHANG;

  return (
    <>
      <path
        d={`M${-rimHalfWidth} 2H${rimHalfWidth}L${baseHalfWidth} ${potHeight}H${-baseHalfWidth}Z`}
        fill="var(--terracotta-500)"
      />
      <path
        d={`M${-rim} 0h16v10h-14ZM${rim} 0h-16v10h14Z`}
        fill="var(--terracotta-400)"
      />
    </>
  );
}

function Grass({ geometry }: { geometry: PotGeometry }) {
  return (
    <rect
      x={-geometry.rimHalfWidth}
      y={0}
      width={geometry.rimHalfWidth * 2}
      height={6}
      rx={3}
      fill="var(--green-300)"
    />
  );
}

function SensorProbe({ geometry }: { geometry: PotGeometry }) {
  const { rimHalfWidth, soilTop, soilBottom } = geometry;
  const length = Math.min(PROBE_LENGTH, (soilBottom - soilTop) * 0.8);

  return (
    <g data-testid="pot-probe" transform={`translate(${rimHalfWidth * 0.42} ${soilTop})`}>
      <rect x={-2.5} y={-3} width={5} height={length} rx={1} fill="var(--stone-800)" />
      <rect x={-6.5} y={-19} width={13} height={17} rx={3} fill="var(--green-800)" />
    </g>
  );
}

function AlertLine({ geometry, threshold }: { geometry: PotGeometry; threshold: number }) {
  const y = getMoistureY(geometry, threshold);
  const soilHalfWidth = getSoilHalfWidth(geometry, y);
  const path = `M${-soilHalfWidth - 13} ${y}H${soilHalfWidth}`;

  return (
    <g data-testid="pot-alert-line" fill="none">
      <path d={path} stroke="var(--surface)" strokeWidth={3} />
      <path d={path} stroke="var(--ink)" strokeWidth={1.4} strokeDasharray="4 3" />
    </g>
  );
}

/**
 * Draws a plant in a pot that is cut open, so the soil shows how much water is left.
 * Screen readers skip it. Whoever shows it must say the same in text.
 */
export default function PotDrawing({
  shape,
  potDepthClass,
  moisture,
  previousMoisture = null,
  threshold = null,
  hasSensor = true,
  faded = false,
}: PotDrawingProps) {
  const soilClipId = useId();
  const geometry = getPotGeometry(potDepthClass, shape);
  const { width, height, potHeight, rimHalfWidth, soilTop, soilBottom, foliageScale } = geometry;
  const soilPath = getSoilPath(geometry);
  const wave = rimHalfWidth / 4;

  return (
    <svg
      className={`pot-drawing${faded ? " pot-drawing--faded" : ""}`}
      viewBox={`${-width / 2} ${potHeight - height} ${width} ${height}`}
      style={{ width: `calc(${width}px * var(--pot-scale, 1))` }}
      aria-hidden="true"
      focusable="false"
    >
      <clipPath id={soilClipId}>
        <path d={soilPath} />
      </clipPath>

      {/* The probe takes the right side of the pot, so the plant stands a little to the left. */}
      <g transform={`translate(${hasSensor ? -rimHalfWidth * 0.2 : 0} ${soilTop}) scale(${foliageScale})`}>
        <PotFoliage shape={shape} />
      </g>

      {potDepthClass !== "in_ground" && <Pot geometry={geometry} />}

      <path d={soilPath} fill={moisture == null ? "var(--stone-200)" : "var(--soil-dry)"} />
      {moisture != null && (
        <g clipPath={`url(#${soilClipId})`}>
          <path
            data-testid="pot-wet-soil"
            className="pot-drawing__wet-soil"
            style={
              {
                "--wet-soil-y": `${getMoistureY(geometry, moisture)}px`,
                "--wet-soil-start-y": `${getMoistureY(geometry, previousMoisture ?? moisture)}px`,
              } as CSSProperties
            }
            d={
              `M${-rimHalfWidth} 0q${wave / 2}-4 ${wave} 0${`t${wave} 0`.repeat(7)}` +
              `V${potHeight}H${-rimHalfWidth}Z`
            }
          />
        </g>
      )}
      <g fill="var(--ink)" opacity={0.14}>
        {SOIL_GRAINS.map(([across, down]) => {
          const y = soilTop + (soilBottom - soilTop) * down;
          return <circle key={down} cx={getSoilHalfWidth(geometry, y) * across} cy={y} r={1.2} />;
        })}
      </g>

      {potDepthClass === "in_ground" && <Grass geometry={geometry} />}
      {moisture != null && threshold != null && <AlertLine geometry={geometry} threshold={threshold} />}
      {hasSensor && <SensorProbe geometry={geometry} />}
    </svg>
  );
}
