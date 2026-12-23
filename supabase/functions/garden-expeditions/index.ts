// Garden expeditions: set up the sanctuary, send teams out, bring them back, and complete due
// expeditions (cron).

import { createServiceRoleClient, findSignedInCaller } from "../_shared/auth.ts";
import {
  buildErrorResponse,
  CORS_HEADERS,
  HttpError,
  isCronRequest,
  jsonResponse,
  optionsResponse,
  readJsonBody,
} from "../_shared/http.ts";
import type { DurationKey } from "../_shared/domain/gardenCatalog.ts";
import {
  bootstrapSanctuary,
  cancelExpedition,
  completeDueExpeditions,
  setIntroCompleted,
  startExpedition,
  welcomeExpedition,
} from "./sanctuary.ts";

type Action =
  | "bootstrap"
  | "depart"
  | "complete_due"
  | "cancel"
  | "welcome"
  // Older versions of the app send grant_care, which does the same work as bootstrap.
  | "grant_care"
  | "mark_intro";

interface RequestBody {
  action?: Action;
  destinationId?: string;
  durationKey?: DurationKey;
  team?: string[];
  expeditionId?: string;
  introCompleted?: boolean;
}

/** Runs the requested action and builds its response; errors are turned into responses by the caller. */
async function handleGardenExpeditionsRequest(req: Request): Promise<Response> {
  const body = await readJsonBody<RequestBody>(req);
  const action: Action = body.action ?? "bootstrap";
  const admin = createServiceRoleClient();

  if (action === "complete_due") {
    if (!isCronRequest(req)) throw new HttpError(401, "Unauthorized");
    const result = await completeDueExpeditions(admin);
    return jsonResponse({ success: true, ...result }, CORS_HEADERS);
  }

  const { user } = await findSignedInCaller(req);

  if (action === "bootstrap" || action === "grant_care") {
    await bootstrapSanctuary(admin, user.id);
    return jsonResponse({ success: true }, CORS_HEADERS);
  }
  if (action === "depart") {
    if (!body.destinationId || !body.durationKey || !body.team) {
      throw new HttpError(400, "destinationId, durationKey, and team are required");
    }
    const result = await startExpedition(admin, user.id, body.destinationId, body.durationKey, body.team);
    return jsonResponse(result, CORS_HEADERS);
  }
  if (action === "cancel") {
    if (!body.expeditionId) throw new HttpError(400, "expeditionId required");
    await cancelExpedition(admin, user.id, body.expeditionId);
    return jsonResponse({ success: true }, CORS_HEADERS);
  }
  if (action === "welcome") {
    if (!body.expeditionId) throw new HttpError(400, "expeditionId required");
    return jsonResponse(await welcomeExpedition(admin, user.id, body.expeditionId), CORS_HEADERS);
  }
  if (action === "mark_intro") {
    await setIntroCompleted(admin, user.id, body.introCompleted !== false);
    return jsonResponse({ success: true }, CORS_HEADERS);
  }
  throw new HttpError(400, `Unknown action: ${action}`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return optionsResponse(req, CORS_HEADERS);
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, CORS_HEADERS, 405);

  try {
    return await handleGardenExpeditionsRequest(req);
  } catch (error) {
    return buildErrorResponse(error, "garden-expeditions", CORS_HEADERS);
  }
});
