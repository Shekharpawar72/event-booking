import { Pool, PoolClient, types } from 'pg';
import { config } from '../config';

// Return NUMERIC columns (prices) as JS numbers instead of strings.
types.setTypeParser(types.builtins.NUMERIC, (value) => Number(value));

let pool: Pool | undefined;

/** Lazily created shared connection pool. */
export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({ connectionString: config.databaseUrl });
  }
  return pool;
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}

/** Anything that can run a query: the pool or a client inside a transaction. */
export type Queryable = Pick<PoolClient, 'query'>;

/** Runs `work` inside a transaction, committing on success and rolling back on any error. */
export async function withTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
