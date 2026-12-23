import { describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import { DEFAULT_HUMIDITY_CONFIG } from "../../../_shared/domain/deviceDefaults.ts";

describe("DEFAULT_HUMIDITY_CONFIG", () => {
  it("starts new sensors with the ESP32 calibration and an 8-hour sleep", () => {
    assertEquals(DEFAULT_HUMIDITY_CONFIG, {
      minHumidityThreshold: 15,
      airValue: 2400,
      waterValue: 850,
      sleepDurationSeconds: 8 * 60 * 60,
    });
  });
});
