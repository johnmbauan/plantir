import type { FoliageShape } from "@/constants/foliage";
import type { PotDepthClass } from "@/constants/potDepth";

/**
 * Holds the measures of a pot drawing. The middle of the rim is the point 0,0. Down is positive, so the pot
 * goes from 0 to potHeight, and the leaves are above 0.
 */
export interface PotGeometry {
  width: number;
  /** Height of the whole drawing: the leaves and the pot. */
  height: number;
  potHeight: number;
  /** Half the width of the pot at its rim. */
  rimHalfWidth: number;
  /** Half the width of the pot at its bottom. */
  baseHalfWidth: number;
  soilTop: number;
  soilBottom: number;
  /** Larger pots hold larger plants. */
  foliageScale: number;
}

const POT_SIZES: Record<PotDepthClass, { height: number; rimWidth: number }> = {
  compact: { height: 48, rimWidth: 64 },
  small: { height: 60, rimWidth: 74 },
  medium: { height: 74, rimWidth: 84 },
  large: { height: 90, rimWidth: 92 },
  deep: { height: 108, rimWidth: 98 },
  in_ground: { height: 52, rimWidth: 116 },
};

const FOLIAGE_HEIGHTS: Record<FoliageShape, number> = {
  broad: 76,
  bushy: 62,
  tall: 88,
  trailing: 46,
  cactus: 45,
  flower: 65,
};

/** The plants are drawn to suit a medium pot. */
const FOLIAGE_RIM_WIDTH = POT_SIZES.medium.rimWidth;

const WALL_THICKNESS = 6;
const POT_TAPER = 0.72;

/** The rim is a little wider than the pot. */
export const RIM_OVERHANG = 4;

/** Works out the measures for a pot of a certain size with a certain plant. */
export function getPotGeometry(potDepthClass: PotDepthClass | null, shape: FoliageShape): PotGeometry {
  const { height: potHeight, rimWidth } = POT_SIZES[potDepthClass ?? "medium"];
  const isInGround = potDepthClass === "in_ground";
  const rimHalfWidth = rimWidth / 2;
  const foliageScale = isInGround ? 1 : rimWidth / FOLIAGE_RIM_WIDTH;

  return {
    width: rimWidth + RIM_OVERHANG * 2,
    height: potHeight + Math.ceil(FOLIAGE_HEIGHTS[shape] * foliageScale),
    potHeight,
    rimHalfWidth,
    baseHalfWidth: isInGround ? rimHalfWidth : rimHalfWidth * POT_TAPER,
    soilTop: isInGround ? 4 : 9,
    soilBottom: isInGround ? potHeight : potHeight - WALL_THICKNESS,
    foliageScale,
  };
}

/** Works out half the width of the soil at a certain depth. */
export function getSoilHalfWidth(geometry: PotGeometry, y: number): number {
  const { rimHalfWidth, baseHalfWidth, potHeight } = geometry;
  if (rimHalfWidth === baseHalfWidth) return rimHalfWidth;
  return rimHalfWidth - ((rimHalfWidth - baseHalfWidth) * y) / potHeight - WALL_THICKNESS;
}

/** Works out how deep in the drawing a moisture level is. The soil is full at 100% and empty at 0%. */
export function getMoistureY({ soilTop, soilBottom }: PotGeometry, percent: number): number {
  const share = Math.min(100, Math.max(0, percent)) / 100;
  return soilBottom - (soilBottom - soilTop) * share;
}
