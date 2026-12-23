// Holds the HTTP plumbing every Edge Function shares: CORS headers, JSON responses, reading the
// body and the environment, and turning errors into responses.

/** Holds the CORS headers the browser-facing functions send: any origin, with POST and OPTIONS. */
export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

/**
 * Holds an error a handler throws on purpose, which becomes a response with this status. The
 * `code` is sent as `error` in the body: a short code or message the app can match or show.
 */
export class HttpError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code);
    this.name = "HttpError";
  }
}

/** Builds a JSON response with the given CORS headers and status. */
export function jsonResponse(
  body: unknown,
  corsOriginHeaders: Record<string, string> = {},
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsOriginHeaders },
  });
}

/**
 * Builds the answer to a CORS preflight request. It reflects the headers the browser asks to
 * send, so no fixed allow-list can drift out of step with the app.
 */
export function optionsResponse(req: Request, corsOriginHeaders: Record<string, string>): Response {
  const requestedHeaders = req.headers.get("Access-Control-Request-Headers") ?? "";
  return new Response(null, {
    status: 204,
    headers: {
      ...corsOriginHeaders,
      "Access-Control-Allow-Headers": requestedHeaders,
    },
  });
}

/** Reads the request body as JSON, and refuses a body that is not valid JSON with a 400. */
export async function readJsonBody<T>(req: Request): Promise<T> {
  try {
    return await req.json() as T;
  } catch {
    throw new HttpError(400, "Invalid JSON body");
  }
}

/**
 * Reads an environment variable the function cannot run without. A missing one is logged by name
 * and becomes a 500, so the response never says which secret is missing.
 */
export function readRequiredEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) {
    console.error(`Missing environment variable ${name}`);
    throw new HttpError(500, "Missing environment variables");
  }
  return value;
}

/**
 * Tells whether a request comes from a scheduled job: its `apikey` header holds the service role
 * key or the cron key.
 */
export function isCronRequest(req: Request): boolean {
  const apiKey = req.headers.get("apikey");
  if (!apiKey) return false;
  return apiKey === Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || apiKey === Deno.env.get("CRON_API_KEY");
}

/**
 * Builds the response for an error a handler threw. An HttpError keeps its status and code. Any
 * other error is logged under the function's name and becomes a generic 500, so database and
 * provider messages never reach the caller.
 */
export function buildErrorResponse(
  error: unknown,
  functionName: string,
  corsOriginHeaders: Record<string, string> = {},
): Response {
  if (error instanceof HttpError) {
    return jsonResponse({ error: error.code }, corsOriginHeaders, error.status);
  }
  console.error(`${functionName} error:`, describeError(error));
  return jsonResponse({ error: "Internal error" }, corsOriginHeaders, 500);
}

/** Gives the message of an Error, or of a Supabase error, which is a plain object with a message. */
function describeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) return String(error.message);
  return String(error);
}
