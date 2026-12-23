import { describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import { buildPlantSpeciesRow, getDetailPayload } from "../../plant-species-detail/speciesRow.ts";

const UPDATED_AT = "2026-06-01T12:00:00.000Z";

describe("getDetailPayload", () => {
  it("unwraps the detail from result, data or plant, or takes the answer as it is", () => {
    assertEquals(getDetailPayload({ result: { pid: "a" } }), { pid: "a" });
    assertEquals(getDetailPayload({ data: { pid: "b" } }), { pid: "b" });
    assertEquals(getDetailPayload({ plant: { pid: "c" } }), { pid: "c" });
    assertEquals(getDetailPayload({ pid: "d" }), { pid: "d" });
  });

  it("gives null for an answer that is not an object", () => {
    assertEquals(getDetailPayload(null), null);
    assertEquals(getDetailPayload([1, 2]), null);
  });
});

describe("buildPlantSpeciesRow", () => {
  it("reads OpenPlantbook's own field names", () => {
    const detail = {
      pid: "monstera-deliciosa",
      common_name: "Swiss Cheese Plant",
      scientific_name: "Monstera deliciosa",
      aliases: ["Monstera"],
      image_url: "https://example.com/monstera.jpg",
      min_soil_moist: 20,
      max_soil_moist: "60",
      min_env_humid: 40,
      max_env_humid: 80,
      min_temp: 16.4,
      max_temp: 30,
      sunlight: " indirect ",
      updated_at: "2025-01-01",
    };
    const row = buildPlantSpeciesRow("monstera-deliciosa", detail, UPDATED_AT);
    assertEquals(row.scientificName, "Monstera deliciosa");
    assertEquals(row.displayName, "Swiss Cheese Plant");
    assertEquals(row.commonNames, ["Swiss Cheese Plant", "Monstera"]);
    assertEquals(row.imageUrl, "https://example.com/monstera.jpg");
    assertEquals([row.minSoilMoisture, row.maxSoilMoisture], [20, 60]);
    assertEquals([row.minEnvHumidity, row.maxEnvHumidity], [40, 80]);
    assertEquals([row.minTemperatureCelsius, row.maxTemperatureCelsius], [16, 30]);
    assertEquals(row.sunlight, "indirect");
    assertEquals(row.sourceUpdatedAt, "2025-01-01");
    assertEquals(row.updatedAt, UPDATED_AT);
    assertEquals(row.rawPayload, detail);
  });

  it("reads the other spellings of each field", () => {
    const row = buildPlantSpeciesRow("x", {
      scientificName: "Ficus lyrata",
      displayName: "Fiddle-leaf fig",
      imageUrl: "https://example.com/fig.jpg",
      minSoilMoisture: 15,
      max_soil_moisture: 55,
      minTemperatureCelsius: 12,
      updatedAt: "2025-02-02",
    }, UPDATED_AT);
    assertEquals(row.scientificName, "Ficus lyrata");
    assertEquals(row.displayName, "Fiddle-leaf fig");
    assertEquals(row.imageUrl, "https://example.com/fig.jpg");
    assertEquals([row.minSoilMoisture, row.maxSoilMoisture], [15, 55]);
    assertEquals(row.minTemperatureCelsius, 12);
    assertEquals(row.sourceUpdatedAt, "2025-02-02");
  });

  it("names the species by its scientific name, then by its id, when it has no common name", () => {
    assertEquals(buildPlantSpeciesRow("x", { pid: "ficus-elastica" }, UPDATED_AT).displayName, "ficus-elastica");
    const bare = buildPlantSpeciesRow("bare-id", {}, UPDATED_AT);
    assertEquals(bare.displayName, "bare-id");
    assertEquals(bare.commonNames, ["bare-id"]);
  });

  it("drops percentages and temperatures outside a sensible range", () => {
    const row = buildPlantSpeciesRow("x", { min_soil_moist: -1, max_soil_moist: 101, min_temp: -81, max_temp: 101 }, UPDATED_AT);
    assertEquals([row.minSoilMoisture, row.maxSoilMoisture], [null, null]);
    assertEquals([row.minTemperatureCelsius, row.maxTemperatureCelsius], [null, null]);
  });
});
