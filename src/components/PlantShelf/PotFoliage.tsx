import type { ReactNode } from "react";
import type { FoliageShape } from "@/constants/foliage";

const LIGHT_LEAF = "var(--green-400)";
const MIDDLE_LEAF = "color-mix(in srgb, var(--green-400), var(--green-500))";
const DARK_LEAF = "var(--green-500)";

interface LeafProps {
  /** Where the leaf is attached. */
  x: number;
  y: number;
  length: number;
  width: number;
  /** 0 points up, 90 points right. */
  angle: number;
  color?: string;
}

function Leaf({ x, y, length, width, angle, color = MIDDLE_LEAF }: LeafProps) {
  const outline =
    `M0 0 C${width} ${-length * 0.25} ${width} ${-length * 0.75} 0 ${-length} ` +
    `C${-width} ${-length * 0.75} ${-width} ${-length * 0.25} 0 0Z`;

  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <path d={outline} fill={color} />
      <path d={`M0 ${-length * 0.1}V${-length * 0.76}`} stroke="var(--green-700)" strokeWidth={1} opacity={0.45} />
    </g>
  );
}

function Stems({ path }: { path: string }) {
  return <path d={path} fill="none" stroke="var(--green-600)" strokeWidth={2.4} strokeLinecap="round" />;
}

function Blossom({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} fill="var(--danger-200)">
      {[0, 72, 144, 216, 288].map((angle) => (
        <ellipse key={angle} cy={-4.4} rx={3.4} ry={4.6} transform={`rotate(${angle})`} />
      ))}
      <circle r={2.2} fill="var(--danger-400)" />
    </g>
  );
}

const FOLIAGE: Record<FoliageShape, ReactNode> = {
  broad: (
    <>
      <Stems path="M0 0C-2-20-18-24-20-34M0 0C2-20 18-26 22-36M0 0V-40" />
      <Leaf x={-20} y={-32} length={34} width={17} angle={-38} color={DARK_LEAF} />
      <Leaf x={22} y={-34} length={34} width={17} angle={40} color={DARK_LEAF} />
      <Leaf x={0} y={-36} length={40} width={19} angle={2} />
    </>
  ),
  bushy: (
    <>
      <Stems path="M0 0V-34M0-12L-16-30M0-12L16-30" />
      <Leaf x={-14} y={-16} length={18} width={8} angle={-78} color={DARK_LEAF} />
      <Leaf x={14} y={-16} length={18} width={8} angle={78} color={DARK_LEAF} />
      <Leaf x={-16} y={-28} length={22} width={10} angle={-50} color={LIGHT_LEAF} />
      <Leaf x={16} y={-28} length={22} width={10} angle={50} color={LIGHT_LEAF} />
      <Leaf x={-8} y={-32} length={24} width={11} angle={-22} />
      <Leaf x={9} y={-32} length={24} width={11} angle={24} />
      <Leaf x={0} y={-34} length={28} width={12} angle={0} color={LIGHT_LEAF} />
    </>
  ),
  tall: (
    <>
      <Stems path="M0 0V-66" />
      <Leaf x={0} y={-14} length={26} width={12} angle={-64} color={DARK_LEAF} />
      <Leaf x={0} y={-22} length={26} width={12} angle={60} color={DARK_LEAF} />
      <Leaf x={0} y={-36} length={28} width={13} angle={-52} />
      <Leaf x={0} y={-44} length={28} width={13} angle={50} />
      <Leaf x={0} y={-58} length={28} width={13} angle={-24} color={LIGHT_LEAF} />
      <Leaf x={0} y={-60} length={28} width={13} angle={26} color={LIGHT_LEAF} />
    </>
  ),
  trailing: (
    <>
      <Stems path="M0 0C-10-24-34-22-40 6M0 0C10-26 34-24 42 0M0 0V-22" />
      <Leaf x={-40} y={4} length={24} width={12} angle={186} color={LIGHT_LEAF} />
      <Leaf x={42} y={-2} length={24} width={12} angle={172} color={LIGHT_LEAF} />
      <Leaf x={-24} y={-16} length={24} width={12} angle={-40} color={DARK_LEAF} />
      <Leaf x={24} y={-18} length={24} width={12} angle={42} color={DARK_LEAF} />
      <Leaf x={0} y={-18} length={28} width={14} angle={0} />
    </>
  ),
  cactus: (
    <>
      <path d="M10-14h8a5 5 0 0 0 5-5v-9a4.5 4.5 0 0 0-9 0v4h-4Z" fill={DARK_LEAF} />
      <path d="M-11 2V-34a11 11 0 0 1 22 0V2Z" fill={MIDDLE_LEAF} />
      <path d="M-4-4V-34M4-4V-34" stroke="var(--green-700)" strokeWidth={1} opacity={0.45} />
    </>
  ),
  flower: (
    <>
      <Leaf x={0} y={-6} length={30} width={9} angle={-66} color={DARK_LEAF} />
      <Leaf x={0} y={-6} length={30} width={9} angle={64} color={DARK_LEAF} />
      <Stems path="M0 0C-2-30 4-50 24-55" />
      <Blossom x={24} y={-55} />
      <Blossom x={11} y={-49} />
      <Blossom x={3} y={-35} />
    </>
  ),
};

/** Draws a plant without its pot, as part of an SVG. It grows upwards from the point 0,0. */
export default function PotFoliage({ shape }: { shape: FoliageShape }) {
  return <g data-testid={`foliage-${shape}`}>{FOLIAGE[shape]}</g>;
}
