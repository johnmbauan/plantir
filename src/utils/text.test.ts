import { describe, expect, it } from "vitest";
import { capitalizeFirstLetter, joinNamesAsList } from "./text";

describe("capitalizeFirstLetter", () => {
  it("changes only the first letter", () => {
    expect(capitalizeFirstLetter("ocimum basilicum")).toBe("Ocimum basilicum");
    expect(capitalizeFirstLetter("mar 23 DIC")).toBe("Mar 23 DIC");
  });

  it("leaves an empty text empty", () => {
    expect(capitalizeFirstLetter("")).toBe("");
  });
});

describe("joinNamesAsList", () => {
  it("joins three names with commas and the word for and", () => {
    expect(joinNamesAsList(["Brin", "Peek", "Chime"], "and")).toBe("Brin, Peek and Chime");
    expect(joinNamesAsList(["Brin", "Peek", "Chime"], "e")).toBe("Brin, Peek e Chime");
  });

  it("joins two names with the word for and only", () => {
    expect(joinNamesAsList(["Brin", "Peek"], "and")).toBe("Brin and Peek");
  });

  it("returns one name unchanged, and no names as empty text", () => {
    expect(joinNamesAsList(["Brin"], "and")).toBe("Brin");
    expect(joinNamesAsList([], "and")).toBe("");
  });
});
