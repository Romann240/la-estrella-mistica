import { cents, idColumn, therapyModalityEnum, timestamps } from '@estrella/api/db';
import { sql } from 'drizzle-orm';
import { boolean, check, integer, pgTable, text, uuid } from 'drizzle-orm/pg-core';

/** Tablas del módulo therapies. `image_asset_id` → `media_assets` está en la migración a mano. */
export const therapiesTherapies = pgTable(
  'therapies_therapies',
  {
    id: idColumn(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    summary: text('summary').notNull(),
    /** Sin promesas de salud (R-THER-02). */
    description: text('description').notNull(),
    durationMinutes: integer('duration_minutes'),
    modalities: therapyModalityEnum('modalities').array().notNull(),
    /** Orientativo: no se cobra online. */
    referencePriceCents: cents('reference_price_cents'),
    imageAssetId: uuid('image_asset_id'),
    position: integer('position').notNull().default(0),
    active: boolean('active').notNull().default(false),
    ...timestamps(),
  },
  () => [
    check('therapies_therapies_duration_check', sql`duration_minutes > 0`),
    check('therapies_therapies_modalities_check', sql`cardinality(modalities) > 0`),
    check('therapies_therapies_reference_price_check', sql`reference_price_cents >= 0`),
  ],
);
