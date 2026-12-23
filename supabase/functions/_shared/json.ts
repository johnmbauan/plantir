/** Serialises a value as JSON, turning Postgres bigint columns (JS BigInt) into numbers. */
export function stringifyJsonWithBigInts(value: unknown): string {
  return JSON.stringify(value, (_key, v) => (typeof v === "bigint" ? Number(v) : v));
}
