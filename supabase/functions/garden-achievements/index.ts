// Garden achievements: evaluate unlocks, record client events / dashboard visits,
// and run the daily healthy-streak snapshot (cron).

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
import {
  evaluateUserAchievements,
  trackClientEventAndEvaluate,
  trackDashboardVisitAndEvaluate,
  runDailyHealthyStreakSnapshot,
} from "./gardenAchievements.ts";

type Action =
  | "evaluate"
  | "record_client_event"
  | "dashboard_visit"
  | "snapshot_streaks";

interface RequestBody {
  action?: Action;
  eventKey?: string;
}

/** Runs the requested action and builds its response; errors are turned into responses by the caller. */
async function handleGardenAchievementsRequest(req: Request): Promise<Response> {
  const body = await readJsonBody<RequestBody>(req);
  const action: Action = body.action ?? "evaluate";
  const admin = createServiceRoleClient();

  if (action === "snapshot_streaks") {
    if (!isCronRequest(req)) throw new HttpError(401, "Unauthorized");
    const result = await runDailyHealthyStreakSnapshot(admin);
    return jsonResponse({ success: true, ...result }, CORS_HEADERS);
  }

  const { user } = await findSignedInCaller(req);

  if (action === "evaluate") {
    return jsonResponse(await evaluateUserAchievements(admin, user.id), CORS_HEADERS);
  }
  if (action === "record_client_event") {
    if (!body.eventKey) throw new HttpError(400, "eventKey required");
    return jsonResponse(await trackClientEventAndEvaluate(admin, user.id, body.eventKey), CORS_HEADERS);
  }
  if (action === "dashboard_visit") {
    return jsonResponse(await trackDashboardVisitAndEvaluate(admin, user.id), CORS_HEADERS);
  }
  throw new HttpError(400, `Unknown action: ${action}`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return optionsResponse(req, CORS_HEADERS);
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, CORS_HEADERS, 405);

  try {
    return await handleGardenAchievementsRequest(req);
  } catch (error) {
    return buildErrorResponse(error, "garden-achievements", CORS_HEADERS);
  }
});
