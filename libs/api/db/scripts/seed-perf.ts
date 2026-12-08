// 2000 productos de ejemplo para las pruebas de búsqueda del 05. Uso: pnpm db:seed:perf
import { createPool } from '../src';
import { seedExample, seedPerformance } from '../src/seed';
import { requireDatabaseUrl, runScript } from './env';

runScript(async () => {
  const pool = createPool(requireDatabaseUrl());
  try {
    await seedExample(pool, { adminEmail: process.env['SEED_ADMIN_EMAIL'] });
    const created = await seedPerformance(pool);
    console.log(`Seed de carga listo: ${created} productos nuevos.`);
  } finally {
    await pool.end();
  }
});
