import { afterEach, beforeEach, describe, it } from "jsr:@std/testing/bdd";
import { assertEquals, assertRejects, assertThrows } from "jsr:@std/assert";
import { stub } from "jsr:@std/testing/mock";
import {
  buildErrorResponse,
  CORS_HEADERS,
  HttpError,
  isCronRequest,
  jsonResponse,
  optionsResponse,
  readJsonBody,
  readRequiredEnv,
} from "../../_shared/http.ts";
import { stubEnv } from "../utils/supabase_env.ts";

describe("jsonResponse", () => {
  describe("status code", () => {
    it("defaults to 200", () => {
      assertEquals(jsonResponse({ ok: true }, {}).status, 200);
    });

    it("uses the provided status code", () => {
      assertEquals(jsonResponse({}, {}, 201).status, 201);
      assertEquals(jsonResponse({}, {}, 400).status, 400);
      assertEquals(jsonResponse({}, {}, 500).status, 500);
    });
  });

  describe("Content-Type header", () => {
    it("is set to application/json", () => {
      assertEquals(jsonResponse({}, {}).headers.get("Content-Type"), "application/json");
    });

    it("can be overridden by a CORS header with the same name", () => {
      // corsOriginHeaders spreads after the default, so it wins
      const res = jsonResponse({}, { "Content-Type": "text/plain" });
      assertEquals(res.headers.get("Content-Type"), "text/plain");
    });
  });

  describe("body serialisation", () => {
    it("serialises an object to JSON", async () => {
      const body = { name: "monstera", count: 3, nested: { ok: true } };
      assertEquals(await jsonResponse(body, {}).json(), body);
    });

    it("serialises null", async () => {
      assertEquals(await jsonResponse(null, {}).json(), null);
    });

    it("serialises an array", async () => {
      assertEquals(await jsonResponse([1, 2, 3], {}).json(), [1, 2, 3]);
    });
  });

  describe("CORS headers", () => {
    it("includes a single CORS header", () => {
      const cors = { "Access-Control-Allow-Origin": "https://example.com" };
      assertEquals(
        jsonResponse({}, cors).headers.get("Access-Control-Allow-Origin"),
        "https://example.com",
      );
    });

    it("includes multiple CORS headers", () => {
      const cors = {
        "Access-Control-Allow-Origin": "https://example.com",
        "Access-Control-Allow-Methods": "GET, POST",
      };
      const res = jsonResponse({}, cors);
      assertEquals(res.headers.get("Access-Control-Allow-Origin"), "https://example.com");
      assertEquals(res.headers.get("Access-Control-Allow-Methods"), "GET, POST");
    });
  });
});

describe("optionsResponse", () => {
  describe("status and body", () => {
    it("returns status 204", () => {
      const req = new Request("https://example.com", { method: "OPTIONS" });
      assertEquals(optionsResponse(req, {}).status, 204);
    });

    it("has an empty body", async () => {
      const req = new Request("https://example.com", { method: "OPTIONS" });
      assertEquals(await optionsResponse(req, {}).text(), "");
    });
  });

  describe("Access-Control-Allow-Headers", () => {
    it("echoes the Access-Control-Request-Headers from the request", () => {
      const req = new Request("https://example.com", {
        method: "OPTIONS",
        headers: { "Access-Control-Request-Headers": "Content-Type, Authorization" },
      });
      assertEquals(
        optionsResponse(req, {}).headers.get("Access-Control-Allow-Headers"),
        "Content-Type, Authorization",
      );
    });

    it("falls back to an empty string when the request header is absent", () => {
      const req = new Request("https://example.com", { method: "OPTIONS" });
      assertEquals(optionsResponse(req, {}).headers.get("Access-Control-Allow-Headers"), "");
    });
  });

  describe("CORS origin headers", () => {
    it("includes the provided CORS headers in the response", () => {
      const req = new Request("https://example.com", { method: "OPTIONS" });
      const cors = {
        "Access-Control-Allow-Origin": "https://example.com",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
      };
      const res = optionsResponse(req, cors);
      assertEquals(res.headers.get("Access-Control-Allow-Origin"), "https://example.com");
      assertEquals(res.headers.get("Access-Control-Allow-Methods"), "POST, OPTIONS");
    });
  });
});

describe("CORS_HEADERS", () => {
  it("allows any origin to POST", () => {
    assertEquals(CORS_HEADERS["Access-Control-Allow-Origin"], "*");
    assertEquals(CORS_HEADERS["Access-Control-Allow-Methods"], "POST, OPTIONS");
  });
});

describe("readJsonBody", () => {
  it("returns the parsed body", async () => {
    const req = new Request("https://example.com", { method: "POST", body: '{"action":"evaluate"}' });
    assertEquals(await readJsonBody(req), { action: "evaluate" });
  });

  it("refuses a body that is not valid JSON with a 400", async () => {
    const req = new Request("https://example.com", { method: "POST", body: "not json" });
    const error = await assertRejects(() => readJsonBody(req), HttpError);
    assertEquals(error.status, 400);
    assertEquals(error.code, "Invalid JSON body");
  });
});

describe("readRequiredEnv", () => {
  let restoreEnv: () => void;
  beforeEach(() => {
    restoreEnv = stubEnv({ PRESENT: "value" });
  });
  afterEach(() => restoreEnv());

  it("returns a variable that is set", () => {
    assertEquals(readRequiredEnv("PRESENT"), "value");
  });

  it("logs the missing name and throws a generic 500", () => {
    using errorStub = stub(console, "error", () => {});
    const error = assertThrows(() => readRequiredEnv("ABSENT"), HttpError);
    assertEquals(error.status, 500);
    assertEquals(error.code, "Missing environment variables");
    assertEquals(errorStub.calls[0].args, ["Missing environment variable ABSENT"]);
  });
});

describe("isCronRequest", () => {
  let restoreEnv: () => void;
  beforeEach(() => {
    restoreEnv = stubEnv({ SUPABASE_SERVICE_ROLE_KEY: "service-key", CRON_API_KEY: "cron-key" });
  });
  afterEach(() => restoreEnv());

  function buildRequest(apiKey?: string): Request {
    return new Request("https://example.com", { headers: apiKey ? { apikey: apiKey } : {} });
  }

  it("accepts the service role key and the cron key", () => {
    assertEquals(isCronRequest(buildRequest("service-key")), true);
    assertEquals(isCronRequest(buildRequest("cron-key")), true);
  });

  it("refuses any other key and a missing one", () => {
    assertEquals(isCronRequest(buildRequest("anon-key")), false);
    assertEquals(isCronRequest(buildRequest()), false);
  });
});

describe("buildErrorResponse", () => {
  it("keeps the status and code of an HttpError", async () => {
    const res = buildErrorResponse(new HttpError(409, "not_connected"), "test-function", CORS_HEADERS);
    assertEquals(res.status, 409);
    assertEquals(await res.json(), { error: "not_connected" });
    assertEquals(res.headers.get("Access-Control-Allow-Origin"), "*");
  });

  it("logs any other error and answers a generic 500", async () => {
    using errorStub = stub(console, "error", () => {});
    const res = buildErrorResponse(new Error("relation does not exist"), "test-function");
    assertEquals(res.status, 500);
    assertEquals(await res.json(), { error: "Internal error" });
    assertEquals(errorStub.calls[0].args, ["test-function error:", "relation does not exist"]);
  });

  it("logs the message of a Supabase error, which is a plain object", () => {
    using errorStub = stub(console, "error", () => {});
    buildErrorResponse({ message: "duplicate key", code: "23505" }, "test-function");
    assertEquals(errorStub.calls[0].args, ["test-function error:", "duplicate key"]);
  });
});
