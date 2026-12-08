import { Client } from 'pg';
import { createDatabase, createPool } from '../src/lib/client';
import { runMigrations } from '../src/lib/migrate';

/** Base con las migraciones aplicadas, de la que se copia cada base de test (D4 del 03B). */
export const TEMPLATE_DATABASE = 'estrella_template';

/** La misma URL apuntando a otra base. */
export function withDatabase(url: string, database: string): string {
  const parsed = new URL(url);
  parsed.pathname = `/${database}`;
  return parsed.toString();
}

export async function withClient<T>(url: string, run: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

/** Crea la base template y le aplica las migraciones. Corre una vez por proceso de test. */
export async function prepareTemplate(adminUrl: string): Promise<void> {
  await withClient(adminUrl, (client) => client.query(`CREATE DATABASE ${TEMPLATE_DATABASE}`));
  const pool = createPool(withDatabase(adminUrl, TEMPLATE_DATABASE), { max: 1 });
  try {
    await runMigrations(createDatabase(pool));
  } finally {
    // Una base solo sirve de template si nadie está conectado.
    await pool.end();
  }
}
