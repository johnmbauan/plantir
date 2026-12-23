import { useTranslation } from "react-i18next";

/** The sensor seen from the side: cap, body and the black tip with its white line, drawn in a 358 × 250 box. */
function SensorProbe() {
  return (
    <>
      <rect x="117" y="12" width="46" height="24" rx="6" fill="var(--green-700)" />
      <rect x="119" y="36" width="42" height="34" rx="3" fill="var(--green-800)" />
      <path d="M126 70h28v136l-14 16l-14 -16z" fill="#26302a" />
      <rect x="126" y="116" width="28" height="4" fill="var(--surface)" />
    </>
  );
}

interface PointerLabelProps {
  /** Where the pointer touches the drawing. */
  pointX: number;
  pointY: number;
  /** The label, one line of the drawing per line of text. */
  text: string;
}

/** Draws a terracotta pointer from a spot on the sensor to a label of one or more lines. */
function PointerLabel({ pointX, pointY, text }: PointerLabelProps) {
  const lines = text.split("\n");
  const labelX = 214;
  const firstLineY = pointY - 12;
  return (
    <>
      <path d={`M${pointX} ${pointY}H${labelX - 6}`} stroke="var(--terracotta-700)" strokeWidth="2" strokeLinecap="round" />
      <circle cx={pointX} cy={pointY} r="3.5" fill="var(--terracotta-700)" />
      <text x={labelX} y={firstLineY} fill="var(--terracotta-700)" fontSize="15" fontWeight="700">
        {lines.map((line, index) => (
          <tspan key={line} x={labelX} dy={index === 0 ? 0 : 19}>
            {line}
          </tspan>
        ))}
      </text>
    </>
  );
}

/** Draws the sensor's black tip in a glass of water, with the white line just under the surface. */
export function SensorInWaterDrawing() {
  const { t } = useTranslation();
  return (
    <svg className="calibration-drawing" viewBox="0 0 358 250" role="img" aria-label={t("calibrationWizard.wet.drawingAlt")}>
      <SensorProbe />
      <path d="M70 108h140l-10 132h-120z" fill="var(--water-400)" fillOpacity="0.38" />
      <path d="M70 108h140" stroke="var(--water-700)" strokeWidth="2.5" />
      <path d="M60 60l20 180h120l20 -180" fill="none" stroke="var(--water-700)" strokeWidth="2.5" strokeLinejoin="round" />
      <PointerLabel pointX={158} pointY={118} text={t("calibrationWizard.wet.drawingLabel")} />
    </svg>
  );
}

/** Draws the sensor held up with its black tip in open air, nothing touching it. */
export function SensorInAirDrawing() {
  const { t } = useTranslation();
  return (
    <svg className="calibration-drawing" viewBox="0 0 358 250" role="img" aria-label={t("calibrationWizard.dry.drawingAlt")}>
      <SensorProbe />
      <g fill="none" stroke="var(--water-300)" strokeWidth="2.5" strokeLinecap="round">
        <path d="M84 120c8 -6 16 -6 24 0" />
        <path d="M78 160c8 -6 16 -6 24 0" />
        <path d="M86 200c8 -6 16 -6 24 0" />
        <path d="M172 140c8 -6 16 -6 24 0" />
        <path d="M176 190c8 -6 16 -6 24 0" />
      </g>
      <PointerLabel pointX={158} pointY={170} text={t("calibrationWizard.dry.drawingLabel")} />
    </svg>
  );
}
