import { Pool, PoolClient } from "pg";
import _once from "lodash/once";

// Defaults match docker-compose.yml so local setup works without a .env file
export const _getDBConnection = () =>
  new Pool({
    host: process.env.DB_HOST ?? "localhost",
    port: Number(process.env.DB_PORT ?? 5555),
    user: process.env.DB_USER ?? "admin",
    password: process.env.DB_PASSWORD ?? "password",
    database: process.env.DB_NAME ?? "database",
    ssl: false,
  });

export const getDBConnection = _once(_getDBConnection);

// Runs fn inside BEGIN/COMMIT, rolls back on any error and always returns the client to the pool
export const withTransaction = async <T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> => {
  const client = await getDBConnection().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};
