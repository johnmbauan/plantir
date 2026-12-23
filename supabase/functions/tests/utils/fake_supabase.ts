// Holds a stand-in for the Supabase client that answers each table from a fixed map, so tests can
// run the Edge Function code without a database.

/** Holds what a fake table answers: the rows (or one row) and, optionally, an error. */
export type FakeTableAnswer = { data: unknown; error?: { message?: string; code?: string } | unknown | null };

/** Holds the arguments a test saw on one table's queries: the order, the limit and the rows written. */
export type RecordedQueryCalls = {
  orderArgs: Array<[string, { ascending?: boolean }?]>;
  limitArgs: number[];
  insertArgs: unknown[];
  updateArgs: unknown[];
  upsertArgs: unknown[];
};

/**
 * Builds a query that resolves to `{ data, error }` however it is chained. Every chain method
 * returns the same query, so a chain can be awaited directly or through `maybeSingle()`.
 */
function buildFakeQuery(data: unknown, error: unknown, calls: RecordedQueryCalls) {
  const answer = Promise.resolve({ data, error });
  const query: Record<string, unknown> = {
    select: () => query,
    eq: () => query,
    not: () => query,
    in: () => query,
    lte: () => query,
    gte: () => query,
    insert: (rows: unknown) => {
      calls.insertArgs.push(rows);
      return query;
    },
    update: (changes: unknown) => {
      calls.updateArgs.push(changes);
      return query;
    },
    upsert: (rows: unknown) => {
      calls.upsertArgs.push(rows);
      return query;
    },
    limit: (count: number) => {
      calls.limitArgs.push(count);
      return query;
    },
    order: (column: string, options?: { ascending?: boolean }) => {
      calls.orderArgs.push([column, options]);
      return query;
    },
    maybeSingle: () => answer,
    single: () => answer,
    then: (onFulfilled: (value: unknown) => unknown, onRejected?: (reason: unknown) => unknown) =>
      answer.then(onFulfilled, onRejected),
    catch: (onRejected: (reason: unknown) => unknown) => answer.catch(onRejected),
  };
  return query;
}

/**
 * Creates a fake Supabase client backed by a map of table answers.
 *
 * - A bare table name ("plants") answers every query on that table.
 * - A numbered key ("notifications:2") answers only that query on the table, counting from 1, and
 *   wins over the bare name.
 * - A table with no key answers `{ data: [], error: null }`.
 *
 * Pass `recordedCalls` to see the order, limit, insert, update and upsert arguments of each table, and
 * `email` to choose what `auth.admin.getUserById` returns (null means no user).
 */
export function createFakeSupabaseClient(
  tables: Record<string, FakeTableAnswer>,
  options: { email?: string | null; recordedCalls?: Record<string, RecordedQueryCalls> } = {},
) {
  const queryCounts: Record<string, number> = {};
  const recordedCalls = options.recordedCalls ?? {};
  return {
    from(table: string) {
      queryCounts[table] = (queryCounts[table] ?? 0) + 1;
      const answer = tables[`${table}:${queryCounts[table]}`] ?? tables[table] ?? { data: [], error: null };
      recordedCalls[table] ??= { orderArgs: [], limitArgs: [], insertArgs: [], updateArgs: [], upsertArgs: [] };
      return buildFakeQuery(answer.data, answer.error ?? null, recordedCalls[table]);
    },
    auth: {
      admin: {
        getUserById: async () => ({
          data: { user: options.email === null ? null : { email: options.email ?? "test@example.com" } },
        }),
      },
    },
  };
}
