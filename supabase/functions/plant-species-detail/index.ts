// Edge function that fetches one species from OpenPlantbook for a signed-in caller, stores it in
// the plant_species cache and returns the stored row.

import { createServiceRoleClient, findSignedInCaller } from "../_shared/auth.ts";
import {
  buildErrorResponse,
  CORS_HEADERS,
  HttpError,
  jsonResponse,
  optionsResponse,
  readJsonBody,
  readRequiredEnv,
} from "../_shared/http.ts";
import { fetchOpenPlantbookJson, OPEN_PLANTBOOK_BASE_URL } from "../_shared/openPlantbook.ts";
import { buildPlantSpeciesRow, getDetailPayload } from "./speciesRow.ts";

const REQUEST_TIMEOUT_MS = 10000;

/** Holds what the app sends. */
interface DetailRequestBody {
  sourceSpeciesId?: string;
}

/** Fetches one species detail from OpenPlantbook, with its care information. */
async function fetchOpenPlantbookDetail(
  sourceSpeciesId: string,
  openPlantbookApiKey: string,
): Promise<Record<string, unknown>> {
  // We request care info in the same round-trip so the app can show guidance immediately.
  const url =
    `${OPEN_PLANTBOOK_BASE_URL}/plant/detail/${encodeURIComponent(sourceSpeciesId)}?include=care`;
  const parsed = await fetchOpenPlantbookJson(url, REQUEST_TIMEOUT_MS, openPlantbookApiKey);

  const detail = getDetailPayload(parsed);
  if (!detail) {
    throw new Error("OpenPlantbook detail payload is empty");
  }
  return detail;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return optionsResponse(req, CORS_HEADERS);
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, CORS_HEADERS, 405);
  }

  let sourceSpeciesId: string;
  let openPlantbookApiKey: string;
  try {
    openPlantbookApiKey = readRequiredEnv("OPENPLANTBOOK_API_KEY");
    await findSignedInCaller(req);
    const body = await readJsonBody<DetailRequestBody>(req);
    sourceSpeciesId = body.sourceSpeciesId?.trim() ?? "";
    if (!sourceSpeciesId) throw new HttpError(400, "sourceSpeciesId is required");
  } catch (error) {
    return buildErrorResponse(error, "plant-species-detail", CORS_HEADERS);
  }

  try {
    const detail = await fetchOpenPlantbookDetail(sourceSpeciesId, openPlantbookApiKey);

    const normalized = buildPlantSpeciesRow(sourceSpeciesId, detail, new Date().toISOString());

    // Cache by provider+provider-id so repeated requests refresh instead of duplicating rows.
    const { data: upserted, error: upsertError } = await createServiceRoleClient()
      .from("plant_species")
      .upsert(normalized, {
        onConflict: "source,sourceSpeciesId",
        ignoreDuplicates: false,
      })
      .select("*")
      .single();

    if (upsertError || !upserted) {
      throw new Error(upsertError?.message ?? "Failed to cache species");
    }

    return jsonResponse({ species: upserted }, CORS_HEADERS);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("plant-species-detail:", message);
    return jsonResponse({ error: "Failed to fetch species details" }, CORS_HEADERS, 502);
  }
});
