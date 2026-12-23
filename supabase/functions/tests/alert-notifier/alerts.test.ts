import { afterAll, beforeAll, describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import { assertSpyCall, assertSpyCalls, stub } from "jsr:@std/testing/mock";
import {
  getOfflineAlertsToSend,
  getWateringAlertsToSend,
  sendOfflineAlerts,
  sendWateringAlerts,
} from "../../alert-notifier/alerts.ts";
import type { OfflineRow, WateringRow } from "../../alert-notifier/types.ts";
import { OFFLINE_SLEEP_MULTIPLIER } from "../../_shared/domain/plantHealth.ts";
import { json, routedFetch, stubEnv } from "../utils/supabase_env.ts";
import { createFakePostgresConnection } from "../utils/fake_postgres.ts";

const BOT_TOKEN = "test-bot-token";
const SUPABASE_URL = "https://test.supabase.co";
const SERVICE_KEY = "test-service-key";

// The realtime broadcast reads the project URL and service role key from the environment.
let restoreEnv: () => void;
beforeAll(() => {
  restoreEnv = stubEnv({ SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY });
});
afterAll(() => restoreEnv());

function notifRow() {
  return { id: "notif-1", created_at: "2024-01-01T00:00:00Z" };
}

// ---------------------------------------------------------------------------
// Row factories
// ---------------------------------------------------------------------------

function makeWateringRow(overrides: Partial<WateringRow> = {}): WateringRow {
  return {
    userId: "user-1",
    chatId: "chat-1",
    browserEnabled: false,
    emailEnabled: false,
    email: null,
    plantId: 1,
    plantName: "Monstera",
    imageUrl: null,
    humidity: 20,
    potDepthClass: null,
    minHumidityThreshold: 30,
    isOutdoor: false,
    weatherLat: null,
    weatherLng: null,
    locale: "en",
    notificationTimezone: "UTC",
    ...overrides,
  };
}

function makeOfflineRow(overrides: Partial<OfflineRow> = {}): OfflineRow {
  return {
    userId: "user-1",
    chatId: "chat-1",
    browserEnabled: false,
    emailEnabled: false,
    email: null,
    plantId: 1,
    plantName: "Monstera",
    lastSeenAt: "2024-01-01T12:00:00Z",
    notificationTimezone: "UTC",
    locale: "en",
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// sendWateringAlerts
// ---------------------------------------------------------------------------

describe("sendWateringAlerts", () => {
  describe("empty results", () => {
    it("returns an empty array when the query returns no rows", async () => {
      const client = createFakePostgresConnection([{ rows: [] }]);
      assertEquals(
        (await sendWateringAlerts(client as any, BOT_TOKEN)).alerts,
        [],
      );
    });

    it("skips rows whose effective humidity is still above the threshold", async () => {
      // raw 20% with large → effective ~32%, above threshold 30
      const client = createFakePostgresConnection([
        {
          rows: [
            makeWateringRow({
              humidity: 20,
              potDepthClass: "large",
              minHumidityThreshold: 30,
            }),
          ],
        },
        { rows: [] },
      ]);
      using fetchStub = stub(globalThis, "fetch", async () => json({ ok: true }));
      const result = (await sendWateringAlerts(client as any, BOT_TOKEN)).alerts;
      assertEquals(result, []);
      assertSpyCalls(fetchStub, 0);
    });
  });

  describe("threshold rule", () => {
    it("sends no alert when the effective humidity equals the threshold", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeWateringRow({ humidity: 30, minHumidityThreshold: 30 })] },
        { rows: [] },
      ]);
      using fetchStub = stub(globalThis, "fetch", async () => json({ ok: true }));
      const result = (await sendWateringAlerts(client as any, BOT_TOKEN)).alerts;
      assertEquals(result, []);
      assertSpyCalls(fetchStub, 0);
    });

    it("sends an alert one point below the threshold", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeWateringRow({ humidity: 29, minHumidityThreshold: 30 })] },
        { rows: [] },
      ]);
      using _fetchStub = stub(globalThis, "fetch", async () => json({ ok: true }));
      const result = (await sendWateringAlerts(client as any, BOT_TOKEN)).alerts;
      assertEquals(result.length, 1);
    });
  });

  describe("Telegram delivery", () => {
    it("sends a text message when chatId is set and imageUrl is null", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeWateringRow()] }, // WATERING_QUERY
        { rows: [] },                  // nothing snoozed
      ]);
      using fetchStub = stub(globalThis, "fetch", async () => json({ ok: true }));
      const result = (await sendWateringAlerts(client as any, BOT_TOKEN)).alerts;
      assertSpyCalls(fetchStub, 1);
      assertSpyCall(fetchStub, 0, {
        args: [
          `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chat_id: "chat-1", text: "⚠️ Warning! Plant Monstera needs water! Moisture reading: 20%" }),
          },
        ],
      });
      assertEquals(result[0].telegram, true);
    });

    it("sends Italian copy when the user's locale is it", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeWateringRow({ locale: "it" })] },
        { rows: [] },
      ]);
      using fetchStub = stub(globalThis, "fetch", async () => json({ ok: true }));
      await sendWateringAlerts(client as any, BOT_TOKEN);
      assertSpyCall(fetchStub, 0, {
        args: [
          `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chat_id: "chat-1",
              text: "⚠️ Attenzione! La pianta Monstera ha bisogno di acqua! Umidità rilevata: 20%",
            }),
          },
        ],
      });
    });

    it("sends a photo message when imageUrl is present", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeWateringRow({ imageUrl: "https://img.url/plant.jpg" })] },
        { rows: [] }, // nothing snoozed
      ]);
      using fetchStub = stub(globalThis, "fetch", async () => json({ ok: true }));
      const result = (await sendWateringAlerts(client as any, BOT_TOKEN)).alerts;
      assertSpyCalls(fetchStub, 1);
      assertSpyCall(fetchStub, 0, {
        args: [
          `https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chat_id: "chat-1",
              photo: "https://img.url/plant.jpg",
              caption: "⚠️ Warning! Plant Monstera needs water! Moisture reading: 20%",
            }),
          },
        ],
      });
      assertEquals(result[0].telegram, true);
    });

    it("marks telegram=false when Telegram throws a network error", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeWateringRow()] },
        { rows: [] }, 
      ]);
      using _fetch = stub(globalThis, "fetch", async () => {
        throw new Error("Network failure");
      });
      const result = (await sendWateringAlerts(client as any, BOT_TOKEN)).alerts;
      assertEquals(result[0].telegram, false);
    });

    it("marks telegram=false when Telegram refuses the message", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeWateringRow()] },
        { rows: [] },
      ]);
      using _fetch = stub(globalThis, "fetch", async () => json({ ok: false, description: "chat not found" }));
      using _error = stub(console, "error", () => {});
      const result = (await sendWateringAlerts(client as any, BOT_TOKEN)).alerts;
      assertEquals(result[0].telegram, false);
    });

    it("skips Telegram when chatId is empty", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeWateringRow({ chatId: "" })] }, // chatId is empty
        { rows: [] }, // nothing snoozed
      ]);
      using fetchStub = stub(globalThis, "fetch", async () => json({ ok: true }));
      const result = (await sendWateringAlerts(client as any, BOT_TOKEN)).alerts;
      assertSpyCalls(fetchStub, 0);
      assertEquals(result[0].telegram, false);
    });
  });

  describe("browser in-app notification", () => {
    it("creates a browser notification and marks browser=true", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeWateringRow({ chatId: "", browserEnabled: true })] },
        { rows: [] },            // nothing snoozed
        { rows: [] },            // findExisting → no row
        { rows: [notifRow()] },  // INSERT
      ]);
      using _fetch = stub(globalThis, "fetch", routedFetch({
        "realtime": () => new Response(null, { status: 200 }),
      }));
      const result = (await sendWateringAlerts(client as any, BOT_TOKEN)).alerts;
      assertEquals(result[0].browser, true);
    });

    it("marks browser=false when browserEnabled is false", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeWateringRow({ browserEnabled: false })] },
        { rows: [] },
      ]);
      using _fetch = stub(globalThis, "fetch", routedFetch({
        "sendMessage": () => json({ ok: true }),
      }));
      const result = (await sendWateringAlerts(client as any, BOT_TOKEN)).alerts;
      assertEquals(result[0].browser, false);
    });
  });

  describe("snooze filtering", () => {
    it("omits a plant whose userId:plantId is in the snoozed set", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeWateringRow()] },
        { rows: [{ userId: "user-1", plantId: 1 }] }, // plant 1 snoozed
      ]);
      const result = (await sendWateringAlerts(client as any, BOT_TOKEN)).alerts;
      assertEquals(result.length, 0);
    });

    it("includes a plant that belongs to a different user than the snoozed one", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeWateringRow()] },
        { rows: [{ userId: "other-user", plantId: 1 }] }, // different user snoozed
      ]);
      using _fetch = stub(globalThis, "fetch", routedFetch({
        "sendMessage": () => json({ ok: true }),
      }));
      const result = (await sendWateringAlerts(client as any, BOT_TOKEN)).alerts;
      assertEquals(result.length, 1);
    });
  });

  describe("rain forecast integration", () => {
    it("sets rainNote=true for outdoor plants when rain is forecast", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeWateringRow({ isOutdoor: true, weatherLat: 48.8, weatherLng: 2.3 })] },
        { rows: [] },
      ]);
      using _fetch = stub(globalThis, "fetch", routedFetch({
        "open-meteo.com": () => json({ daily: { weather_code: [51, 0] } }),
        "sendMessage": () => json({ ok: true }),
      }));
      const result = (await sendWateringAlerts(client as any, BOT_TOKEN)).alerts;
      assertEquals(result[0].rainNote, true);
    });

    it("sets rainNote=false for outdoor plants when no rain is forecast", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeWateringRow({ isOutdoor: true, weatherLat: 48.8, weatherLng: 2.3 })] },
        { rows: [] },
      ]);
      using _fetch = stub(globalThis, "fetch", routedFetch({
        "open-meteo.com": () => json({ daily: { weather_code: [0, 1] } }),
        "sendMessage": () => json({ ok: true }),
      }));
      const result = (await sendWateringAlerts(client as any, BOT_TOKEN)).alerts;
      assertEquals(result[0].rainNote, false);
    });

    it("sets rainNote=false for indoor plants regardless of forecast", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeWateringRow({ isOutdoor: false })] },
        { rows: [] },
      ]);
      using _fetch = stub(globalThis, "fetch", routedFetch({
        "sendMessage": () => json({ ok: true }),
      }));
      const result = (await sendWateringAlerts(client as any, BOT_TOKEN)).alerts;
      assertEquals(result[0].rainNote, false);
    });
  });

  describe("result shape", () => {
    it("returns plant name and numeric humidity for each alert", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeWateringRow({ plantName: "Rose", humidity: 15 })] },
        { rows: [] },
      ]);
      using _fetch = stub(globalThis, "fetch", routedFetch({
        "sendMessage": () => json({ ok: true }),
      }));
      const [alert] = (await sendWateringAlerts(client as any, BOT_TOKEN)).alerts;
      assertEquals(alert.plant, "Rose");
      assertEquals(alert.humidity, 15);
    });
  });
});

// ---------------------------------------------------------------------------
// sendOfflineAlerts
// ---------------------------------------------------------------------------

describe("sendOfflineAlerts", () => {
  it("passes the allowed number of sleep cycles to the offline query", async () => {
    const client = createFakePostgresConnection();
    await sendOfflineAlerts(client as any, BOT_TOKEN);
    assertEquals(client.queries[0].args, [OFFLINE_SLEEP_MULTIPLIER]);
  });

  describe("empty results", () => {
    it("returns an empty array when the query returns no rows", async () => {
      const client = createFakePostgresConnection([{ rows: [] }]);
      assertEquals(
        (await sendOfflineAlerts(client as any, BOT_TOKEN)).alerts,
        [],
      );
    });
  });

  describe("Telegram delivery", () => {
    it("sends one message for a single offline plant", async () => {
      const client = createFakePostgresConnection([{ rows: [makeOfflineRow()] }]);
      using fetchStub = stub(globalThis, "fetch", async () => json({ ok: true }));
      const result = (await sendOfflineAlerts(client as any, BOT_TOKEN)).alerts;
      assertSpyCalls(fetchStub, 1);
      assertEquals(result[0].telegram, true);
      assertEquals(result[0].browser, false);
    });

    it("groups multiple offline plants under the same chatId into a single message", async () => {
      const client = createFakePostgresConnection([{
        rows: [
          makeOfflineRow({ plantId: 1, plantName: "Rose" }),
          makeOfflineRow({ plantId: 2, plantName: "Orchid" }),
        ],
      }]);
      using fetchStub = stub(globalThis, "fetch", async () => json({ ok: true }));
      const result = (await sendOfflineAlerts(client as any, BOT_TOKEN)).alerts;
      assertSpyCalls(fetchStub, 1);
      assertEquals(result.length, 2);
    });

    it("keeps sending to other chats and building the digest when one chat fails", async () => {
      const client = createFakePostgresConnection([{
        rows: [
          makeOfflineRow({ plantId: 1, chatId: "chat-A", emailEnabled: true, email: "a@example.com" }),
          makeOfflineRow({ plantId: 2, chatId: "chat-B", emailEnabled: true, email: "b@example.com" }),
        ],
      }]);
      let call = 0;
      using _fetch = stub(globalThis, "fetch", async () => {
        call++;
        if (call === 1) throw new Error("Network failure");
        return json({ ok: true });
      });
      using _error = stub(console, "error", () => {});
      const { alerts, digestItems } = await sendOfflineAlerts(client as any, BOT_TOKEN);
      assertEquals(alerts.map((alert) => alert.telegram), [false, true]);
      assertEquals(digestItems.length, 2);
    });

    it("marks telegram=false when Telegram refuses the digest", async () => {
      const client = createFakePostgresConnection([{ rows: [makeOfflineRow()] }]);
      using _fetch = stub(globalThis, "fetch", async () => json({ ok: false, description: "Forbidden" }));
      using _error = stub(console, "error", () => {});
      const result = (await sendOfflineAlerts(client as any, BOT_TOKEN)).alerts;
      assertEquals(result[0].telegram, false);
    });

    it("keeps separate results for two plants with the same name", async () => {
      const client = createFakePostgresConnection([{
        rows: [
          makeOfflineRow({ plantId: 1, plantName: "Basil" }),
          makeOfflineRow({ plantId: 2, plantName: "Basil" }),
        ],
      }]);
      using _fetch = stub(globalThis, "fetch", async () => json({ ok: true }));
      const result = (await sendOfflineAlerts(client as any, BOT_TOKEN)).alerts;
      assertEquals(result.length, 2);
    });

    it("sends separate messages for plants on different chatIds", async () => {
      const client = createFakePostgresConnection([{
        rows: [
          makeOfflineRow({ plantId: 1, chatId: "chat-A" }),
          makeOfflineRow({ plantId: 2, chatId: "chat-B" }),
        ],
      }]);
      using fetchStub = stub(globalThis, "fetch", async () => json({ ok: true }));
      await sendOfflineAlerts(client as any, BOT_TOKEN);
      assertSpyCalls(fetchStub, 2);
    });

    it("sends the full offline message with 'never seen' when lastSeenAt is null", async () => {
      const client = createFakePostgresConnection([{ rows: [makeOfflineRow({ lastSeenAt: null })] }]);
      using fetchStub = stub(globalThis, "fetch", async () => json({ ok: true }));
      await sendOfflineAlerts(client as any, BOT_TOKEN);
      assertSpyCall(fetchStub, 0, {
        args: [
          `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chat_id: "chat-1",
              text: "🔴 Warning! The sensors for the following plants haven't sent data in too long (possible low battery or malfunction):\n\n• Monstera (never seen)",
            }),
          },
        ],
      });
    });

    it("sends Italian copy when the user's locale is it", async () => {
      const client = createFakePostgresConnection([{ rows: [makeOfflineRow({ locale: "it", lastSeenAt: null })] }]);
      using fetchStub = stub(globalThis, "fetch", async () => json({ ok: true }));
      await sendOfflineAlerts(client as any, BOT_TOKEN);
      assertSpyCall(fetchStub, 0, {
        args: [
          `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chat_id: "chat-1",
              text: "🔴 Attenzione! I sensori delle seguenti piante non inviano dati da troppo tempo (possibile batteria scarica o malfunzionamento):\n\n• Monstera (mai rilevato)",
            }),
          },
        ],
      });
    });
  });

  describe("browser in-app notification", () => {
    it("creates a browser notification and marks browser=true for browserEnabled plants", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeOfflineRow({ chatId: "", browserEnabled: true })] },
        { rows: [] },            // findExisting
        { rows: [notifRow()] },  // INSERT
      ]);
      using _fetch = stub(globalThis, "fetch", routedFetch({
        "realtime": () => new Response(null, { status: 200 }),
      }));
      const result = (await sendOfflineAlerts(client as any, BOT_TOKEN)).alerts;
      assertEquals(result[0].browser, true);
    });

    it("groups all offline plants for the same userId into one browser notification", async () => {
      const client = createFakePostgresConnection([
        {
          rows: [
            makeOfflineRow({ plantId: 1, plantName: "Fern", chatId: "", browserEnabled: true }),
            makeOfflineRow({ plantId: 2, plantName: "Cactus", chatId: "", browserEnabled: true }),
          ],
        },
        { rows: [] },           // findExisting
        { rows: [notifRow()] }, // INSERT
      ]);
      using _fetch = stub(globalThis, "fetch", routedFetch({
        "realtime": () => new Response(null, { status: 200 }),
      }));
      const result = (await sendOfflineAlerts(client as any, BOT_TOKEN)).alerts;
      assertEquals(result.length, 2);
      assertEquals(result.every((r) => r.browser), true);
    });
  });

  describe("combined Telegram + browser", () => {
    it("sets both telegram=true and browser=true for a plant on both channels", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeOfflineRow({ browserEnabled: true })] },
        { rows: [] },
        { rows: [notifRow()] },
      ]);
      using _fetch = stub(globalThis, "fetch", routedFetch({
        "sendMessage": () => json({ ok: true }),
        "realtime": () => new Response(null, { status: 200 }),
      }));
      const result = (await sendOfflineAlerts(client as any, BOT_TOKEN)).alerts;
      assertEquals(result[0].telegram, true);
      assertEquals(result[0].browser, true);
    });
  });

  describe("email digest items", () => {
    it("collects a watering digest item when email is enabled", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeWateringRow({ chatId: "", emailEnabled: true, email: "a@b.com" })] },
        { rows: [] },
      ]);
      const result = await sendWateringAlerts(client as any, BOT_TOKEN);
      assertEquals(result.digestItems, [
        {
          userId: "user-1",
          email: "a@b.com",
          locale: "en",
          notificationTimezone: "UTC",
          plantName: "Monstera",
          humidity: 20,
          rainNote: "",
        },
      ]);
    });

    it("omits watering digest items when email is disabled", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeWateringRow({ chatId: "" })] },
        { rows: [] },
      ]);
      const result = await sendWateringAlerts(client as any, BOT_TOKEN);
      assertEquals(result.digestItems, []);
    });

    it("collects an offline digest item when email is enabled", async () => {
      const client = createFakePostgresConnection([
        { rows: [makeOfflineRow({ chatId: "", emailEnabled: true, email: "a@b.com" })] },
      ]);
      const result = await sendOfflineAlerts(client as any, BOT_TOKEN);
      assertEquals(result.digestItems, [
        {
          userId: "user-1",
          email: "a@b.com",
          locale: "en",
          notificationTimezone: "UTC",
          plantName: "Monstera",
          lastSeenAt: "2024-01-01T12:00:00Z",
        },
      ]);
    });

    it("omits offline digest items when email is disabled", async () => {
      const client = createFakePostgresConnection([{ rows: [makeOfflineRow({ chatId: "" })] }]);
      const result = await sendOfflineAlerts(client as any, BOT_TOKEN);
      assertEquals(result.digestItems, []);
    });
  });
});

// ---------------------------------------------------------------------------
// getWateringAlertsToSend and getOfflineAlertsToSend on their own
// ---------------------------------------------------------------------------

describe("getWateringAlertsToSend", () => {
  const noForecasts = new Map();

  it("leaves out snoozed plants and plants at or above the threshold", () => {
    const rows = [
      makeWateringRow({ plantId: 1, humidity: 20 }),
      makeWateringRow({ plantId: 2, humidity: 30 }),
      makeWateringRow({ plantId: 3, humidity: 10 }),
    ];
    const alerts = getWateringAlertsToSend(rows, new Set(["user-1:3"]), noForecasts);
    assertEquals(alerts.map((alert) => alert.row.plantId), [1]);
  });

  it("judges a deep pot on its boosted humidity", () => {
    // A raw 20 % in a deep pot is an effective 33 %, above the threshold of 30.
    const rows = [makeWateringRow({ humidity: 20, potDepthClass: "deep" })];
    assertEquals(getWateringAlertsToSend(rows, new Set(), noForecasts), []);
  });

  it("adds a rain note in the account language for an outdoor plant where rain is expected", () => {
    const rows = [makeWateringRow({ isOutdoor: true, weatherLat: 45, weatherLng: 9, locale: "it" })];
    const forecasts = new Map([["45,9", { isRainForecastForToday: true, isRainForecastForTomorrow: false }]]);
    const [alert] = getWateringAlertsToSend(rows, new Set(), forecasts);
    assertEquals(alert.locale, "it");
    assertEquals(alert.rainNote, "È prevista pioggia oggi: l'annaffiatura potrebbe non essere necessaria.");
  });

  it("adds no rain note for an indoor plant or a dry forecast", () => {
    const forecasts = new Map([["45,9", { isRainForecastForToday: false, isRainForecastForTomorrow: false }]]);
    const rows = [
      makeWateringRow({ plantId: 1, isOutdoor: true, weatherLat: 45, weatherLng: 9 }),
      makeWateringRow({ plantId: 2, isOutdoor: false, weatherLat: 45, weatherLng: 9 }),
    ];
    assertEquals(getWateringAlertsToSend(rows, new Set(), forecasts).map((alert) => alert.rainNote), ["", ""]);
  });
});

describe("getOfflineAlertsToSend", () => {
  it("groups the plants by Telegram chat and by inbox account, and collects the email items", () => {
    const rows = [
      makeOfflineRow({ plantId: 1, chatId: "chat-1", browserEnabled: true, emailEnabled: true, email: "a@b.com" }),
      makeOfflineRow({ plantId: 2, chatId: "chat-1", browserEnabled: false }),
      makeOfflineRow({ plantId: 3, userId: "user-2", chatId: "", browserEnabled: true }),
    ];
    const alerts = getOfflineAlertsToSend(rows);
    assertEquals([...alerts.rowsByTelegramChat.keys()], ["chat-1"]);
    assertEquals(alerts.rowsByTelegramChat.get("chat-1")?.map((row) => row.plantId), [1, 2]);
    assertEquals([...alerts.rowsByInAppUser.keys()], ["user-1", "user-2"]);
    assertEquals(alerts.digestItems.map((item) => item.email), ["a@b.com"]);
  });
});
