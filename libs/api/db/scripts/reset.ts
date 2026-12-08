// Borra y recrea la base de desarrollo. Solo contra localhost (D6 del 03B). Uso: pnpm db:reset
import { Client } from 'pg';
import { assertLocalDatabase, requireDatabaseUrl, runScript } from './env';

runScript(async () => {
  const url = requireDatabaseUrl();
  assertLocalDatabase(url);
  const database = decodeURIComponent(new URL(url).pathname.slice(1));
  if (!/^[a-z0-9_]+$/.test(database)) throw new Error(`Nombre de base inesperado: ${database}`);
  const admin = new URL(url);
  admin.pathname = '/postgres';
  const client = new Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    await client.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
    await client.query(`CREATE DATABASE ${database}`);
    console.log(`Base ${database} recreada vacía. Seguí con pnpm db:migrate y pnpm db:seed.`);
  } finally {
    await client.end();
  }
});
