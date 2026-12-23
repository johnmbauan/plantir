// Opens direct database connections for the functions that need transactions or raw SQL.

import { Pool, type PoolClient } from "postgres";

/**
 * Opens a small connection pool to the database, runs `work` on one connection, and always
 * releases the connection and closes the pool, whether `work` succeeds or throws.
 */
export async function withDatabaseConnection<T>(
  databaseUrl: string,
  work: (connection: PoolClient) => Promise<T>,
): Promise<T> {
  const pool = new Pool(databaseUrl, 3, true);
  try {
    const connection = await pool.connect();
    try {
      return await work(connection);
    } finally {
      connection.release();
    }
  } finally {
    await pool.end();
  }
}

/**
 * Runs `work` inside a transaction on the connection. It commits when `work` returns and rolls
 * back when it throws, so a caller that must record something and still fail should return a
 * result and throw only after this returns.
 */
export async function withTransaction<T>(connection: PoolClient, work: () => Promise<T>): Promise<T> {
  await connection.queryObject("BEGIN");
  let result: T;
  try {
    result = await work();
  } catch (error) {
    // A failed rollback must not hide the error that caused it.
    await connection.queryObject("ROLLBACK").catch((rollbackError) => {
      console.error("Rollback failed:", rollbackError);
    });
    throw error;
  }
  await connection.queryObject("COMMIT");
  return result;
}
