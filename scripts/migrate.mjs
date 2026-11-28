import { readdir, readFile } from 'node:fs/promises';
import { Pool } from 'pg';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
});

try {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Serialize migration runners across application replicas/deployments.
    await client.query('SELECT pg_advisory_xact_lock(719302814)');
    await client.query(`CREATE TABLE IF NOT EXISTS public.schema_migrations (
      name text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);
    const directory = new URL('../migrations/', import.meta.url);
    const files = (await readdir(directory))
      .filter((name) => /^\d+.*\.sql$/.test(name))
      .sort();
    for (const name of files) {
      const applied = await client.query(
        'SELECT 1 FROM public.schema_migrations WHERE name = $1',
        [name],
      );
      if (applied.rowCount) continue;
      await client.query(await readFile(new URL(name, directory), 'utf8'));
      await client.query(
        'INSERT INTO public.schema_migrations (name) VALUES ($1)',
        [name],
      );
      console.log(`Applied ${name}`);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}
