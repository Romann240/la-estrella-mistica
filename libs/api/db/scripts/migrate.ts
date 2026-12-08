// Aplica las migraciones pendientes sobre DATABASE_URL. Uso: pnpm db:migrate
import { createDatabase, createPool, runMigrations } from '../src';
import { requireDatabaseUrl, runScript } from './env';

runScript(async () => {
  const pool = createPool(requireDatabaseUrl());
  try {
    await runMigrations(createDatabase(pool));
    console.log('Migraciones aplicadas.');
  } finally {
    await pool.end();
  }
});
