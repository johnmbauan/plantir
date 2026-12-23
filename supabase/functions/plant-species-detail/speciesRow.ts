// Turns one OpenPlantbook species detail into the row the plant_species cache stores.

import { OPEN_PLANTBOOK_SOURCE } from "../_shared/openPlantbook.ts";
import {
  getFirstNumber,
  getFirstString,
  getPlainObject,
  getTrimmedString,
  getTrimmedStrings,
} from "../_shared/normalize.ts";

/** Gets a number rounded to a whole value, or null when it falls outside the range. */
function getRoundedWithin(value: number | null, min: number, max: number): number | null {
  if (value == null) return null;
  const rounded = Math.round(value);
  return rounded < min || rounded > max ? null : rounded;
}

/** Gets a percentage rounded to a whole value, or null when it is not between 0 and 100. */
function getBoundedPercent(value: number | null): number | null {
  return getRoundedWithin(value, 0, 100);
}

/** Gets a temperature in °C rounded to a whole value, or null when it is not between -80 and 100. */
function getBoundedTemperature(value: number | null): number | null {
  return getRoundedWithin(value, -80, 100);
}

/**
 * Gets the species detail out of an OpenPlantbook answer, which may wrap it in `result`, `data`
 * or `plant`, or send it bare. It gives null when the answer is not an object.
 */
export function getDetailPayload(payload: unknown): Record<string, unknown> | null {
  const root = getPlainObject(payload);
  if (!root) return null;
  return getPlainObject(root.result) ?? getPlainObject(root.data) ?? getPlainObject(root.plant) ?? root;
}

/**
 * Builds the plant_species row for one species detail. It reads each value from whichever field
 * name OpenPlantbook used, and drops readings outside a sensible range.
 */
export function buildPlantSpeciesRow(
  sourceSpeciesId: string,
  detail: Record<string, unknown>,
  updatedAt: string,
) {
  const scientificName = getFirstString(detail, ["scientific_name", "scientificName", "species", "pid"]);
  const displayName = getFirstString(detail, ["common_name", "display_name", "displayName"]) ??
    scientificName ??
    sourceSpeciesId;
  const commonNames = getTrimmedStrings(detail.aliases);
  if (!commonNames.includes(displayName)) commonNames.unshift(displayName);

  return {
    source: OPEN_PLANTBOOK_SOURCE,
    sourceSpeciesId,
    scientificName,
    displayName,
    commonNames,
    imageUrl: getFirstString(detail, ["image_url", "imageUrl"]),
    minSoilMoisture: getBoundedPercent(
      getFirstNumber(detail, ["min_soil_moist", "min_soil_moisture", "minSoilMoisture"]),
    ),
    maxSoilMoisture: getBoundedPercent(
      getFirstNumber(detail, ["max_soil_moist", "max_soil_moisture", "maxSoilMoisture"]),
    ),
    minEnvHumidity: getBoundedPercent(
      getFirstNumber(detail, ["min_env_humid", "min_env_humidity", "minEnvHumidity"]),
    ),
    maxEnvHumidity: getBoundedPercent(
      getFirstNumber(detail, ["max_env_humid", "max_env_humidity", "maxEnvHumidity"]),
    ),
    minTemperatureCelsius: getBoundedTemperature(
      getFirstNumber(detail, ["min_temp", "min_temp_celsius", "minTemperatureCelsius"]),
    ),
    maxTemperatureCelsius: getBoundedTemperature(
      getFirstNumber(detail, ["max_temp", "max_temp_celsius", "maxTemperatureCelsius"]),
    ),
    sunlight: getTrimmedString(detail.sunlight),
    soil: getTrimmedString(detail.soil),
    watering: getTrimmedString(detail.watering),
    fertilization: getTrimmedString(detail.fertilization),
    pruning: getTrimmedString(detail.pruning),
    rawPayload: detail,
    sourceUpdatedAt: getFirstString(detail, ["updated_at", "updatedAt"]),
    updatedAt,
  };
}
