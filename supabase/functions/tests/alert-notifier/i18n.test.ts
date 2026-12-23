import { describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import {
  buildEmailSubject,
  buildOfflineInAppCopy,
  buildOfflinePlantLine,
  buildOfflineTelegramText,
  buildWateringInAppCopy,
  buildWateringTelegramCaption,
  formatLastSeen,
  getAlertText,
} from "../../alert-notifier/i18n.ts";

describe("getAlertText", () => {
  it("fills each value into the text of the account language", () => {
    assertEquals(getAlertText("en", "wateringTitle", { plantName: "Basil" }), "Basil needs water");
    assertEquals(getAlertText("it", "wateringTitle", { plantName: "Basil" }), "Basil ha bisogno di acqua");
  });

  it("leaves a missing value empty", () => {
    assertEquals(getAlertText("en", "wateringTitle"), " needs water");
  });
});

describe("formatLastSeen", () => {
  it("says the sensor was never seen when it has no reading", () => {
    assertEquals(formatLastSeen("en", null, "UTC"), "never seen");
    assertEquals(formatLastSeen("it", null, "UTC"), "mai rilevato");
  });

  it("writes English dates day-first, in the account time zone", () => {
    assertEquals(formatLastSeen("en", "2026-03-04T10:05:00Z", "UTC"), "last reading 04/03/2026, 10:05:00");
    assertEquals(formatLastSeen("en", "2026-03-04T10:05:00Z", "Europe/Rome"), "last reading 04/03/2026, 11:05:00");
  });

  it("writes Italian dates in the Italian format", () => {
    assertEquals(formatLastSeen("it", "2026-03-04T10:05:00Z", "UTC"), "ultima lettura 04/03/2026, 10:05:00");
  });
});

describe("buildWateringTelegramCaption", () => {
  it("adds the rain note below the alert when there is one", () => {
    assertEquals(
      buildWateringTelegramCaption("en", "Basil", 12, "Rain is expected today."),
      "⚠️ Warning! Plant Basil needs water! Moisture reading: 12%\n\n🌧️ Rain is expected today.",
    );
  });

  it("gives only the alert when there is no rain note", () => {
    assertEquals(
      buildWateringTelegramCaption("en", "Basil", 12, ""),
      "⚠️ Warning! Plant Basil needs water! Moisture reading: 12%",
    );
  });
});

describe("buildWateringInAppCopy", () => {
  it("puts the rain note on its own line after the reading", () => {
    assertEquals(buildWateringInAppCopy("en", "Basil", 12, "Rain soon."), {
      title: "Basil needs water",
      body: "Moisture reading: 12%\nRain soon.",
    });
  });
});

describe("offline copy", () => {
  const line = buildOfflinePlantLine("en", "Fern", null, "UTC");

  it("builds one bullet line per offline plant", () => {
    assertEquals(line, "• Fern (never seen)");
  });

  it("lists the lines under the Telegram warning", () => {
    assertEquals(
      buildOfflineTelegramText("en", [line]),
      "🔴 Warning! The sensors for the following plants haven't sent data in too long (possible low battery or malfunction):\n\n• Fern (never seen)",
    );
  });

  it("names the plant in the inbox title when only one is offline, and counts them otherwise", () => {
    assertEquals(buildOfflineInAppCopy("en", ["Fern"], [line]).title, "Fern is offline");
    assertEquals(buildOfflineInAppCopy("it", ["Fern", "Basil"], [line, line]).title, "2 sensori offline");
    assertEquals(
      buildOfflineInAppCopy("en", ["Fern"], [line]).body,
      "The following plants haven't sent data in too long:\n\n• Fern (never seen)",
    );
  });
});

describe("buildEmailSubject", () => {
  it("uses the plant name for a single watering alert", () => {
    assertEquals(buildEmailSubject("en", ["Basil"], []), "Basil needs water");
  });

  it("counts plants when several need water", () => {
    assertEquals(buildEmailSubject("en", ["Basil", "Fern"], []), "2 plants need water");
  });

  it("uses the plant name for a single offline sensor", () => {
    assertEquals(buildEmailSubject("en", [], ["Monstera"]), "Monstera is offline");
  });

  it("counts sensors when several are offline", () => {
    assertEquals(buildEmailSubject("en", [], ["Monstera", "Fern"]), "2 sensors offline");
  });

  it("joins watering and offline sections with a middle dot", () => {
    assertEquals(
      buildEmailSubject("en", ["Basil"], ["Monstera"]),
      "Basil needs water · Monstera is offline",
    );
  });

  it("uses Italian copy", () => {
    assertEquals(buildEmailSubject("it", ["Basil"], []), "Basil ha bisogno di acqua");
    assertEquals(buildEmailSubject("it", ["Basil", "Fern"], []), "2 piante hanno bisogno di acqua");
    assertEquals(buildEmailSubject("it", [], ["Monstera"]), "Monstera è offline");
    assertEquals(buildEmailSubject("it", [], ["Monstera", "Fern"]), "2 sensori offline");
  });
});
