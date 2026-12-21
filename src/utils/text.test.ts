import { describe, expect, it } from "vitest";
import { capitalizeFirstLetter } from "./text";

describe("capitalizeFirstLetter", () => {
  it("changes only the first letter", () => {
    expect(capitalizeFirstLetter("ocimum basilicum")).toBe("Ocimum basilicum");
    expect(capitalizeFirstLetter("mar 23 DIC")).toBe("Mar 23 DIC");
  });

  it("leaves an empty text empty", () => {
    expect(capitalizeFirstLetter("")).toBe("");
  });
});
