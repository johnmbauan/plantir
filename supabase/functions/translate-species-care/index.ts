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

// Secrets required:
//   AZURE_TRANSLATOR_API_KEY  — Azure Cognitive Services key
//   AZURE_TRANSLATOR_REGION   — Azure region (e.g. "westeurope")

const AZURE_TRANSLATOR_BASE =
  "https://api.cognitive.microsofttranslator.com/translate?api-version=3.0";

const CARE_FIELDS = ["soil", "sunlight", "watering", "fertilization", "pruning"] as const;

/**
 * Lists the languages care texts may be translated into. The texts come in English, and the
 * locale goes into the Azure URL and the cache key, so anything else is refused.
 */
const SUPPORTED_TRANSLATION_LOCALES = ["it"] as const;
type TranslationLocale = (typeof SUPPORTED_TRANSLATION_LOCALES)[number];

/** Tells whether a requested locale is one care texts may be translated into. */
function isTranslationLocale(value: string): value is TranslationLocale {
  return (SUPPORTED_TRANSLATION_LOCALES as readonly string[]).includes(value);
}
type CareField = (typeof CARE_FIELDS)[number];

interface TranslateRequestBody {
  sourceSpeciesId?: string;
  locale?: string;
}

interface AzureTranslation {
  text: string;
  to: string;
}

interface AzureTranslateResponseItem {
  translations: AzureTranslation[];
}

/** Fetches the translations of several texts from Azure Translator, in the order they were sent. */
async function fetchTranslations(
  texts: string[],
  targetLocale: string,
  apiKey: string,
  region: string,
): Promise<string[]> {
  const url = `${AZURE_TRANSLATOR_BASE}&to=${targetLocale}&from=en`;
  const body = texts.map((text) => ({ Text: text }));

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": apiKey,
      "Ocp-Apim-Subscription-Region": region,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Azure Translator error ${res.status}: ${detail}`);
  }

  const data = (await res.json()) as AzureTranslateResponseItem[];
  return data.map((item) => item.translations[0]?.text ?? "");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return optionsResponse(req, CORS_HEADERS);
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, CORS_HEADERS, 405);
  }

  let sourceSpeciesId: string;
  let locale: TranslationLocale;
  let azureApiKey: string;
  let azureRegion: string;
  try {
    azureApiKey = readRequiredEnv("AZURE_TRANSLATOR_API_KEY");
    azureRegion = readRequiredEnv("AZURE_TRANSLATOR_REGION");
    await findSignedInCaller(req);
    const body = await readJsonBody<TranslateRequestBody>(req);
    sourceSpeciesId = body.sourceSpeciesId?.trim() ?? "";
    if (!sourceSpeciesId) throw new HttpError(400, "sourceSpeciesId is required");
    const requestedLocale = body.locale?.trim() ?? "";
    if (!requestedLocale) throw new HttpError(400, "locale is required");
    if (!isTranslationLocale(requestedLocale)) throw new HttpError(400, "locale is not supported");
    locale = requestedLocale;
  } catch (error) {
    return buildErrorResponse(error, "translate-species-care", CORS_HEADERS);
  }

  const adminClient = createServiceRoleClient();

  // 1. Fetch the species row to get its primary key and English care text.
  const { data: species, error: speciesError } = await adminClient
    .from("plant_species")
    .select("id, soil, sunlight, watering, fertilization, pruning")
    .eq("sourceSpeciesId", sourceSpeciesId)  // column name is camelCase in the DB
    .maybeSingle();

  if (speciesError) {
    console.error("translate-species-care: species lookup error:", speciesError.message);
    return jsonResponse({ error: "Failed to look up species" }, CORS_HEADERS, 500);
  }
  if (!species) {
    return jsonResponse({ error: "Species not found" }, CORS_HEADERS, 404);
  }

  // 2. Check for a cached translation.
  const { data: cached } = await adminClient
    .from("plant_species_translations")
    .select("soil, sunlight, watering, fertilization, pruning")
    .eq("species_id", species.id)
    .eq("locale", locale)
    .maybeSingle();

  if (cached) {
    return jsonResponse({ translation: cached }, CORS_HEADERS);
  }

  // 3. Collect the non-null English texts to translate.
  const fieldQueue: { field: CareField; text: string }[] = [];
  for (const field of CARE_FIELDS) {
    const text = species[field] as string | null;
    if (text) fieldQueue.push({ field, text });
  }

  // 4. Call Azure Translator with all care texts in one batched request.
  const translatedValues: Partial<Record<CareField, string>> = {};
  if (fieldQueue.length > 0) {
    try {
      const translated = await fetchTranslations(
        fieldQueue.map((f) => f.text),
        locale,
        azureApiKey,
        azureRegion,
      );
      for (let i = 0; i < fieldQueue.length; i++) {
        translatedValues[fieldQueue[i].field] = translated[i];
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("translate-species-care: translation error:", msg);
      return jsonResponse({ error: "Translation failed" }, CORS_HEADERS, 502);
    }
  }

  // 5. Upsert the translated row.
  const upsertRow = {
    species_id: species.id,
    locale,
    soil: translatedValues.soil ?? null,
    sunlight: translatedValues.sunlight ?? null,
    watering: translatedValues.watering ?? null,
    fertilization: translatedValues.fertilization ?? null,
    pruning: translatedValues.pruning ?? null,
    translated_at: new Date().toISOString(),
  };

  const { data: upserted, error: upsertError } = await adminClient
    .from("plant_species_translations")
    .upsert(upsertRow, { onConflict: "species_id,locale" })
    .select("soil, sunlight, watering, fertilization, pruning")
    .single();

  if (upsertError || !upserted) {
    console.error("translate-species-care: upsert error:", upsertError?.message);
    return jsonResponse({ error: "Failed to save translation" }, CORS_HEADERS, 500);
  }

  return jsonResponse({ translation: upserted }, CORS_HEADERS);
});
