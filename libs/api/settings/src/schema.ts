import { timestamptz } from '@estrella/api/db';
import { jsonb, pgTable, text, uuid } from 'drizzle-orm/pg-core';

/**
 * Configuración (R-SET-01). `value` se valida con el esquema de la clave en `libs/contracts`;
 * un valor A VALIDAR es el JSON `null` (no el NULL de SQL). `updated_by_account_id` es FK entre
 * módulos (migración a mano).
 */
export const settingsSettings = pgTable('settings_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
  updatedByAccountId: uuid('updated_by_account_id'),
});
