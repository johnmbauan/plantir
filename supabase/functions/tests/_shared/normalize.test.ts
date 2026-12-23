import { describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import {
  getFiniteNumber,
  getFirstNumber,
  getFirstString,
  getPlainObject,
  getTrimmedString,
  getTrimmedStrings,
} from "../../_shared/normalize.ts";

describe("getTrimmedString", () => {
  describe("non-string input", () => {
    it("returns null for numbers", () => assertEquals(getTrimmedString(42), null));
    it("returns null for null", () => assertEquals(getTrimmedString(null), null));
    it("returns null for undefined", () => assertEquals(getTrimmedString(undefined), null));
    it("returns null for objects", () => assertEquals(getTrimmedString({}), null));
    it("returns null for arrays", () => assertEquals(getTrimmedString([]), null));
    it("returns null for booleans", () => assertEquals(getTrimmedString(true), null));
  });

  describe("blank strings", () => {
    it("returns null for empty string", () => assertEquals(getTrimmedString(""), null));
    it("returns null for spaces-only string", () => assertEquals(getTrimmedString("   "), null));
    it("returns null for tab/newline-only string", () => assertEquals(getTrimmedString("\t\n"), null));
  });

  describe("valid strings", () => {
    it("returns the string unchanged when already trimmed", () => {
      assertEquals(getTrimmedString("hello"), "hello");
    });

    it("trims leading and trailing whitespace", () => {
      assertEquals(getTrimmedString("  hello  "), "hello");
    });

    it("trims mixed whitespace characters", () => {
      assertEquals(getTrimmedString("\t world \n"), "world");
    });
  });
});

describe("getTrimmedStrings", () => {
  describe("non-array input", () => {
    it("returns [] for null", () => assertEquals(getTrimmedStrings(null), []));
    it("returns [] for undefined", () => assertEquals(getTrimmedStrings(undefined), []));
    it("returns [] for a string", () => assertEquals(getTrimmedStrings("hello"), []));
    it("returns [] for a number", () => assertEquals(getTrimmedStrings(42), []));
    it("returns [] for a plain object", () => assertEquals(getTrimmedStrings({}), []));
  });

  describe("array filtering", () => {
    it("returns [] for an empty array", () => assertEquals(getTrimmedStrings([]), []));

    it("filters out numbers, null, undefined, booleans and blank strings", () => {
      assertEquals(getTrimmedStrings([1, null, undefined, "", "  ", false, {}]), []);
    });

    it("keeps valid strings while discarding invalid entries", () => {
      assertEquals(getTrimmedStrings(["a", 1, "b", null, "  ", "c"]), ["a", "b", "c"]);
    });
  });

  describe("string normalisation", () => {
    it("trims each string entry", () => {
      assertEquals(getTrimmedStrings(["  hello  ", " world "]), ["hello", "world"]);
    });

    it("preserves all valid strings in order", () => {
      assertEquals(getTrimmedStrings(["foo", "bar", "baz"]), ["foo", "bar", "baz"]);
    });
  });
});

describe("getPlainObject", () => {
  describe("non-object input", () => {
    it("returns null for null", () => assertEquals(getPlainObject(null), null));
    it("returns null for undefined", () => assertEquals(getPlainObject(undefined), null));
    it("returns null for 0", () => assertEquals(getPlainObject(0), null));
    it("returns null for empty string", () => assertEquals(getPlainObject(""), null));
    it("returns null for false", () => assertEquals(getPlainObject(false), null));
    it("returns null for a number", () => assertEquals(getPlainObject(42), null));
    it("returns null for a non-empty string", () => assertEquals(getPlainObject("hello"), null));
    it("returns null for true", () => assertEquals(getPlainObject(true), null));
  });

  describe("array input (excluded even though typeof === 'object')", () => {
    it("returns null for []", () => assertEquals(getPlainObject([]), null));
    it("returns null for a non-empty array", () => assertEquals(getPlainObject([1, 2]), null));
  });

  describe("plain objects", () => {
    it("returns {} for an empty object", () => assertEquals(getPlainObject({}), {}));

    it("returns the object as-is", () => {
      const obj = { a: 1, b: "two", c: true };
      assertEquals(getPlainObject(obj), obj);
    });

    it("returns nested objects", () => {
      const obj = { x: { y: 1 } };
      assertEquals(getPlainObject(obj), obj);
    });
  });
});

describe("getFiniteNumber", () => {
  it("keeps finite numbers and reads numeric text", () => {
    assertEquals(getFiniteNumber(4.5), 4.5);
    assertEquals(getFiniteNumber(" 12 "), 12);
  });

  it("gives null for anything else", () => {
    assertEquals(getFiniteNumber(Number.NaN), null);
    assertEquals(getFiniteNumber(Infinity), null);
    assertEquals(getFiniteNumber("twelve"), null);
    assertEquals(getFiniteNumber("  "), null);
    assertEquals(getFiniteNumber(null), null);
  });
});

describe("getFirstString and getFirstNumber", () => {
  const record = { blank: "  ", name: " Fern ", count: "3", other: 7 };

  it("takes the first named field that holds a value, skipping blank or missing ones", () => {
    assertEquals(getFirstString(record, ["missing", "blank", "name"]), "Fern");
    assertEquals(getFirstNumber(record, ["missing", "name", "count", "other"]), 3);
  });

  it("gives null when no named field holds a value", () => {
    assertEquals(getFirstString(record, ["missing", "blank"]), null);
    assertEquals(getFirstNumber(record, ["missing", "blank"]), null);
  });
});
