// Reads loosely typed values from third-party payloads, such as OpenPlantbook's, into plain types.

/** Gets a value as trimmed text, or null when it is not text or is blank. */
export function getTrimmedString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Gets a value as a list of trimmed texts, leaving out entries that are not text or are blank. */
export function getTrimmedStrings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => getTrimmedString(entry))
    .filter((entry): entry is string => entry !== null);
}

/** Gets a value as a plain object, or null when it is not one (lists count as not). */
export function getPlainObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

/** Gets a value as a finite number, reading numeric text too, or null when it is neither. */
export function getFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

/**
 * Gets the first field, among those named, that holds text. Third-party payloads often spell the
 * same field several ways.
 */
export function getFirstString(record: Record<string, unknown>, fieldNames: string[]): string | null {
  for (const fieldName of fieldNames) {
    const value = getTrimmedString(record[fieldName]);
    if (value != null) return value;
  }
  return null;
}

/** Gets the first field, among those named, that holds a number or numeric text. */
export function getFirstNumber(record: Record<string, unknown>, fieldNames: string[]): number | null {
  for (const fieldName of fieldNames) {
    const value = getFiniteNumber(record[fieldName]);
    if (value != null) return value;
  }
  return null;
}
