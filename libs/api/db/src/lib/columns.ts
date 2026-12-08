import { sql } from 'drizzle-orm';
import { bigint, customType, timestamp, uuid } from 'drizzle-orm/pg-core';

/** PK `uuid` con `uuidv7()` de Postgres 18 (D2 del 01). */
export const idColumn = () =>
  uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`);

/** `timestamptz` en UTC (D4 del 01). */
export const timestamptz = (name: string) =>
  timestamp(name, { withTimezone: true, mode: 'string' });

/** `created_at` y `updated_at` de toda tabla editable. */
export const timestamps = () => ({
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
});

/** Monto en centavos: `bigint` en la base, `number` en TypeScript (seguro hasta 2^53, D3 del 01). */
export const cents = (name: string) => bigint(name, { mode: 'number' });

/** `tsvector` de la búsqueda (ADR 0003). */
export const tsvector = customType<{ data: string }>({
  dataType: () => 'tsvector',
});

/** `inet` (IP de sesiones e intentos). */
export const inet = customType<{ data: string }>({
  dataType: () => 'inet',
});

/** `bytea` (hashes). */
export const bytea = customType<{ data: Buffer }>({
  dataType: () => 'bytea',
});
