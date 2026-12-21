import type { EnrichedPlant } from "@/types";

/** The drawings that can stand for a plant. The database allows the same names. */
export const FOLIAGE_SHAPES = ["broad", "bushy", "tall", "trailing", "cactus", "flower"] as const;

export type FoliageShape = (typeof FOLIAGE_SHAPES)[number];

const DEFAULT_FOLIAGE_SHAPE: FoliageShape = "broad";

/** Common houseplant genera whose leaves do not look like the default drawing. */
const FOLIAGE_SHAPE_BY_GENUS: Record<string, FoliageShape> = {
  ocimum: "bushy",
  mentha: "bushy",
  origanum: "bushy",
  petroselinum: "bushy",
  pilea: "bushy",
  coleus: "bushy",
  begonia: "bushy",
  ficus: "tall",
  citrus: "tall",
  olea: "tall",
  laurus: "tall",
  salvia: "tall",
  rosmarinus: "tall",
  zamioculcas: "tall",
  schefflera: "tall",
  epipremnum: "trailing",
  scindapsus: "trailing",
  hedera: "trailing",
  tradescantia: "trailing",
  ceropegia: "trailing",
  hoya: "trailing",
  cereus: "cactus",
  echinopsis: "cactus",
  mammillaria: "cactus",
  opuntia: "cactus",
  echinocactus: "cactus",
  gymnocalycium: "cactus",
  phalaenopsis: "flower",
  dendrobium: "flower",
  orchidaceae: "flower",
  anthurium: "flower",
  pelargonium: "flower",
  lavandula: "flower",
};

export function isFoliageShape(value: string | null | undefined): value is FoliageShape {
  return value != null && (FOLIAGE_SHAPES as readonly string[]).includes(value);
}

/** Picks a drawing from the genus, which is the first word of the scientific name. */
export function getFoliageShapeForSpecies(scientificName: string | null | undefined): FoliageShape {
  const genus = scientificName?.trim().toLowerCase().split(/\s+/)[0] ?? "";
  return FOLIAGE_SHAPE_BY_GENUS[genus] ?? DEFAULT_FOLIAGE_SHAPE;
}

/** Gets the drawing for a plant: the one the person picked, or else one that suits its species. */
export function getPlantFoliageShape(plant: EnrichedPlant): FoliageShape {
  return plant.foliageShape ?? getFoliageShapeForSpecies(plant.species?.scientificName);
}
