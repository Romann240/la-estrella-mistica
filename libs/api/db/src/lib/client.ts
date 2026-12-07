import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';

/** La base de la API. Cada módulo usa sus propias tablas con este cliente. */
export type Database = NodePgDatabase;

/** Transacción de Drizzle: los módulos la reciben por su API pública (ADR 0002). */
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/** Cliente o transacción: lo que reciben los repositorios. */
export type Executor = Database | Transaction;

export function createPool(
  connectionString: string,
  config: Omit<PoolConfig, 'connectionString'> = {},
): Pool {
  return new Pool({ connectionString, ...config });
}

export function createDatabase(pool: Pool): Database {
  return drizzle({ client: pool });
}
