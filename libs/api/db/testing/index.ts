import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { inject } from 'vitest';
import { createDatabase, createPool, type Database } from '../src/lib/client';
import { TEMPLATE_DATABASE, withClient, withDatabase } from './template';

declare module 'vitest' {
  export interface ProvidedContext {
    /** URL de administración del Postgres de Testcontainers (la publica global-setup.ts). */
    estrellaPgAdminUrl: string;
  }
}

export { TEMPLATE_DATABASE, withDatabase } from './template';

export interface TestDatabase {
  name: string;
  url: string;
  pool: Pool;
  db: Database;
  /** Cierra las conexiones y borra la base. */
  drop(): Promise<void>;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Crea una base nueva copiando la template migrada (`CREATE DATABASE … TEMPLATE`): cada archivo
 * de test tiene su propia base, sin migrar de nuevo. Llamala en `beforeAll` y `drop()` en `afterAll`.
 */
export async function createTestDatabase(): Promise<TestDatabase> {
  const adminUrl = inject('estrellaPgAdminUrl');
  const name = `test_${randomUUID().replaceAll('-', '')}`;
  await withClient(adminUrl, async (client) => {
    // Dos copias a la vez de la misma template chocan ("being accessed by other users"): se reintenta.
    for (let attempt = 1; ; attempt++) {
      try {
        await client.query(`CREATE DATABASE "${name}" TEMPLATE ${TEMPLATE_DATABASE}`);
        return;
      } catch (error) {
        if ((error as { code?: string }).code !== '55006' || attempt >= 50) throw error;
        await sleep(100 * Math.min(attempt, 10));
      }
    }
  });
  const url = withDatabase(adminUrl, name);
  const pool = createPool(url, { max: 5 });
  return {
    name,
    url,
    pool,
    db: createDatabase(pool),
    async drop() {
      await pool.end();
      await withClient(adminUrl, (client) =>
        client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`),
      );
    },
  };
}

/** Espera que una promesa falle con un error de Postgres (código SQLSTATE y, si se pasa, la restricción). */
export async function expectPgError(
  promise: Promise<unknown>,
  expected: { code: string; constraint?: string },
): Promise<void> {
  try {
    await promise;
  } catch (error) {
    const pgError = error as { code?: string; constraint?: string; message?: string };
    if (
      pgError.code !== expected.code ||
      (expected.constraint && pgError.constraint !== expected.constraint)
    ) {
      throw new Error(
        `Esperaba ${expected.code}${expected.constraint ? ` en ${expected.constraint}` : ''} y llegó ${pgError.code} en ${pgError.constraint}: ${pgError.message}`,
        { cause: error },
      );
    }
    return;
  }
  throw new Error(
    `Esperaba el error ${expected.code}${expected.constraint ? ` en ${expected.constraint}` : ''}, pero no falló`,
  );
}
