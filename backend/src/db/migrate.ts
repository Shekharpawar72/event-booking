import { readFileSync } from 'fs';
import path from 'path';
import { closePool, getPool } from './pool';

/** Applies schema.sql to the database in DATABASE_URL. */
export async function migrate(): Promise<void> {
  const sql = readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await getPool().query(sql);
}

if (require.main === module) {
  migrate()
    .then(() => console.log('Database schema is up to date.'))
    .catch((error) => {
      console.error('Migration failed:', error);
      process.exitCode = 1;
    })
    .finally(closePool);
}
