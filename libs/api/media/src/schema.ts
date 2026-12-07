import { idColumn, timestamptz } from '@estrella/api/db';
import { sql } from 'drizzle-orm';
import { bigint, check, integer, jsonb, pgTable, text, uuid } from 'drizzle-orm/pg-core';

/** Tablas del módulo media. `uploaded_by_account_id` → `identity_accounts` está en la migración a mano. */
export const mediaAssets = pgTable(
  'media_assets',
  {
    id: idColumn(),
    storageKey: text('storage_key').notNull().unique(),
    contentType: text('content_type').notNull(),
    byteSize: bigint('byte_size', { mode: 'number' }).notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    /** Versiones redimensionadas: `[{ "width": 400, "key": "…" }]`. */
    renditions: jsonb('renditions').$type<{ width: number; key: string }[]>().notNull().default([]),
    uploadedByAccountId: uuid('uploaded_by_account_id').notNull(),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  () => [
    check(
      'media_assets_content_type_check',
      sql`content_type IN ('image/jpeg', 'image/png', 'image/webp')`,
    ),
    check('media_assets_byte_size_check', sql`byte_size > 0`),
    check('media_assets_dimensions_check', sql`width > 0 AND height > 0`),
  ],
);
