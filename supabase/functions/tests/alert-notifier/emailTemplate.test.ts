import { describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import { buildDigestEmail } from "../../alert-notifier/emailTemplate.ts";

describe("buildDigestEmail", () => {
  it("renders a watering-only digest in English", () => {
    const email = buildDigestEmail({
      locale: "en",
      timezone: "UTC",
      appOrigin: "https://plantir.green",
      watering: [{ plantName: "Basil", humidity: 18, rainNote: "" }],
      offline: [],
    });

    assertEquals(email.subject, "Basil needs water");
    assertEquals(
      email.text,
      [
        "Hi,",
        "",
        "Here's today's plant status:",
        "",
        "These plants need water",
        "• Basil — Moisture reading: 18%",
        "",
        "Open dashboard: https://plantir.green/dashboard",
        "Manage email alerts in Settings: https://plantir.green/settings",
        "",
        "Plantir — home plant caring",
      ].join("\n"),
    );
    assertEquals(email.html.includes('lang="en"'), true);
    assertEquals(email.html.includes("Basil"), true);
    assertEquals(email.html.includes("Moisture reading: 18%"), true);
    assertEquals(email.html.includes("These sensors are offline"), false);
    assertEquals(email.html.includes("https://plantir.green/dashboard"), true);
    assertEquals(email.html.includes("https://plantir.green/settings"), true);
    assertEquals(email.html.includes("https://plantir.green/logo.png"), true);
  });

  it("includes rain notes and last-seen times when both sections are present", () => {
    const email = buildDigestEmail({
      locale: "en",
      timezone: "UTC",
      appOrigin: "https://plantir.green",
      watering: [{
        plantName: "Basil",
        humidity: 12,
        rainNote: "Rain is expected today — watering may not be needed.",
      }],
      offline: [{ plantName: "Monstera", lastSeenAt: null }],
    });

    assertEquals(email.subject, "Basil needs water · Monstera is offline");
    assertEquals(
      email.text.includes(
        "• Basil — Moisture reading: 12% — Rain is expected today — watering may not be needed.",
      ),
      true,
    );
    assertEquals(email.text.includes("These sensors are offline"), true);
    assertEquals(email.text.includes("• Monstera (never seen)"), true);
  });

  it("escapes HTML in plant names", () => {
    const email = buildDigestEmail({
      locale: "en",
      timezone: "UTC",
      appOrigin: "https://plantir.green",
      watering: [{ plantName: "A <b>B</b> & C", humidity: 10, rainNote: "" }],
      offline: [],
    });

    assertEquals(email.html.includes("A &lt;b&gt;B&lt;/b&gt; &amp; C"), true);
    assertEquals(email.html.includes("A <b>B</b>"), false);
    assertEquals(email.text.includes("A <b>B</b> & C"), true);
  });

  it("renders an Italian offline-only digest", () => {
    const email = buildDigestEmail({
      locale: "it",
      timezone: "UTC",
      appOrigin: "https://plantir.green",
      watering: [],
      offline: [{ plantName: "Monstera", lastSeenAt: null }],
    });

    assertEquals(email.subject, "Monstera è offline");
    assertEquals(email.html.includes('lang="it"'), true);
    assertEquals(email.text.includes("Ciao,"), true);
    assertEquals(email.text.includes("Questi sensori sono offline"), true);
    assertEquals(email.text.includes("• Monstera (mai rilevato)"), true);
    assertEquals(email.html.includes("Queste piante hanno bisogno di acqua"), false);
  });
});
