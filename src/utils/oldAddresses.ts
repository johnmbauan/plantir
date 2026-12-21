import { PLANTS_PATH, SENSORS_PATH } from "@/constants/routes";

/**
 * Finds the address that replaced one from before Plants and Sensors became pages of their own.
 * It keeps what the old address asked for:
 * - /dashboard keeps its whole query, such as the plant that an alert email points to.
 * - /plants-center with the sensors tab keeps the sensor to edit, or the request to set one up.
 * - /plants-center with the plants tab shows the plant it named on the Plants page.
 */
export function getReplacementAddress(pathname: string, search: string): string {
  if (pathname !== "/plants-center") return `${PLANTS_PATH}${search}`;

  const params = new URLSearchParams(search);
  if (params.get("tab") === "devices") {
    params.delete("tab");
    const query = params.toString();
    return query ? `${SENSORS_PATH}?${query}` : SENSORS_PATH;
  }

  const plantId = params.get("plantId");
  return plantId ? `${PLANTS_PATH}?highlightPlant=${encodeURIComponent(plantId)}` : PLANTS_PATH;
}
