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
