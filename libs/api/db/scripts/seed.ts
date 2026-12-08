// Seed de ejemplo idempotente. Uso: pnpm db:seed (SEED_ADMIN_EMAIL opcional, en el .env).
import { createPool } from '../src';
import { seedExample } from '../src/seed';
import { requireDatabaseUrl, runScript } from './env';

runScript(async () => {
  const pool = createPool(requireDatabaseUrl());
  try {
    const summary = await seedExample(pool, { adminEmail: process.env['SEED_ADMIN_EMAIL'] });
    console.log('Seed de ejemplo listo:', summary);
  } finally {
    await pool.end();
  }
});
