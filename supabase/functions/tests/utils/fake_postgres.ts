// Holds a stand-in for a Postgres pool connection that answers queries from a fixed list, so tests
// can run the alert code without a database.

/** Holds the rows one fake query answers. */
export type FakeQueryAnswer = { rows: unknown[] };

/** Lists the statements that open or close a transaction, which take no answer. */
const TRANSACTION_STATEMENTS = new Set(["BEGIN", "COMMIT", "ROLLBACK"]);

/** Holds one query a test saw: its SQL, with each tagged-template value written as `$`, and its values. */
export type RecordedQuery = { sql: string; args?: unknown[] };

/**
 * Creates a fake pool connection that answers each query with the next entry of `answers`, and
 * with no rows once the list runs out. BEGIN, COMMIT and ROLLBACK answer no rows without taking an
 * entry. It records each query in `queries`, whether the code calls `queryObject(sql, args)` or
 * uses it as a tagged template.
 */
export function createFakePostgresConnection(answers: FakeQueryAnswer[] = []) {
  const queries: RecordedQuery[] = [];
  let nextAnswer = 0;
  return {
    queries,
    queryObject: async (sqlOrParts: string | TemplateStringsArray, ...values: unknown[]) => {
      if (typeof sqlOrParts === "string") {
        queries.push({ sql: sqlOrParts, args: values[0] as unknown[] | undefined });
        if (TRANSACTION_STATEMENTS.has(sqlOrParts)) return { rows: [] };
      } else {
        queries.push({ sql: sqlOrParts.join("$"), args: values });
      }
      return { rows: (answers[nextAnswer++] ?? { rows: [] }).rows };
    },
    release: () => {},
  };
}
