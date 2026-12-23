import { describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import { stringifyJsonWithBigInts } from "../../_shared/json.ts";

describe("stringifyJsonWithBigInts", () => {
  describe("standard JSON behaviour", () => {
    it("serialises a plain object", () => {
      assertEquals(stringifyJsonWithBigInts({ a: 1, b: "x" }), JSON.stringify({ a: 1, b: "x" }));
    });

    it("serialises null", () => {
      assertEquals(stringifyJsonWithBigInts(null), "null");
    });

    it("serialises an array", () => {
      assertEquals(stringifyJsonWithBigInts([1, 2, 3]), "[1,2,3]");
    });

    it("serialises a nested object", () => {
      assertEquals(stringifyJsonWithBigInts({ outer: { inner: true } }), '{"outer":{"inner":true}}');
    });
  });

  describe("BigInt handling", () => {
    it("converts a top-level BigInt value to Number", () => {
      assertEquals(stringifyJsonWithBigInts({ id: BigInt(42) }), '{"id":42}');
    });

    it("converts a nested BigInt value to Number", () => {
      assertEquals(stringifyJsonWithBigInts({ outer: { inner: BigInt(99) } }), '{"outer":{"inner":99}}');
    });

    it("converts BigInt values inside arrays", () => {
      assertEquals(stringifyJsonWithBigInts([BigInt(1), BigInt(2)]), "[1,2]");
    });

    it("preserves non-BigInt values alongside BigInt", () => {
      const result = JSON.parse(stringifyJsonWithBigInts({ id: BigInt(5), name: "Rose" }));
      assertEquals(result.id, 5);
      assertEquals(result.name, "Rose");
    });
  });
});
