import { cents, idColumn, timestamps, tsvector } from '@estrella/api/db';
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * Tablas del módulo catalog. Las FK hacia `media_assets` están en la migración a mano.
 * `search_category` y `search_attributes` las mantienen triggers (migración a mano) y
 * alimentan `search_vector` (R-CAT-08).
 */

export const catalogCategories = pgTable('catalog_categories', {
  id: idColumn(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  position: integer('position').notNull().default(0),
  imageAssetId: uuid('image_asset_id'),
  active: boolean('active').notNull().default(true),
  ...timestamps(),
});

export const catalogIntentions = pgTable('catalog_intentions', {
  id: idColumn(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  position: integer('position').notNull().default(0),
  active: boolean('active').notNull().default(true),
  ...timestamps(),
});

export const catalogProducts = pgTable(
  'catalog_products',
  {
    id: idColumn(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => catalogCategories.id),
    description: text('description').notNull(),
    usageInstructions: text('usage_instructions'),
    safetyWarnings: text('safety_warnings'),
    /** Ejes de atributo: `["Aroma","Tamaño"]` (R-CAT-01). */
    attributeAxes: jsonb('attribute_axes').$type<string[]>().notNull().default([]),
    pickupOnly: boolean('pickup_only').notNull().default(false),
    featuredRank: integer('featured_rank'),
    active: boolean('active').notNull().default(false),
    /** Nombre de la categoría, copiado por trigger para la búsqueda. */
    searchCategory: text('search_category').notNull().default(''),
    /** Valores de atributos de las variantes activas, copiados por trigger. */
    searchAttributes: text('search_attributes').notNull().default(''),
    searchVector: tsvector('search_vector')
      .notNull()
      .generatedAlwaysAs(
        sql`setweight(to_tsvector('spanish'::regconfig, immutable_unaccent(name)), 'A') || setweight(to_tsvector('spanish'::regconfig, immutable_unaccent(search_category || ' ' || search_attributes)), 'B') || setweight(to_tsvector('spanish'::regconfig, immutable_unaccent(description)), 'C')`,
      ),
    ...timestamps(),
  },
  (t) => [
    check('catalog_products_attribute_axes_check', sql`jsonb_typeof(attribute_axes) = 'array'`),
    check('catalog_products_featured_rank_check', sql`featured_rank > 0`),
    // R-CAT-06: el orden de los destacados no se repite.
    uniqueIndex('catalog_products_featured_rank_key')
      .on(t.featuredRank)
      .where(sql`featured_rank IS NOT NULL`),
    index('catalog_products_search_idx').using('gin', t.searchVector),
    index('catalog_products_category_idx').on(t.categoryId),
    index('catalog_products_active_created_idx').on(t.active, t.createdAt.desc()),
  ],
);

export const catalogProductIntentions = pgTable(
  'catalog_product_intentions',
  {
    productId: uuid('product_id')
      .notNull()
      .references(() => catalogProducts.id, { onDelete: 'cascade' }),
    intentionId: uuid('intention_id')
      .notNull()
      .references(() => catalogIntentions.id),
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.intentionId] }),
    index('catalog_product_intentions_intention_idx').on(t.intentionId),
  ],
);

export const catalogVariants = pgTable(
  'catalog_variants',
  {
    id: idColumn(),
    productId: uuid('product_id')
      .notNull()
      .references(() => catalogProducts.id),
    sku: text('sku').notNull().unique(),
    /** `{"Aroma":"Lavanda"}`; sin ejes, `{}`. */
    attributes: jsonb('attributes').$type<Record<string, string>>().notNull().default({}),
    priceCents: cents('price_cents').notNull(),
    position: integer('position').notNull().default(0),
    active: boolean('active').notNull().default(true),
    ...timestamps(),
  },
  (t) => [
    check('catalog_variants_attributes_check', sql`jsonb_typeof(attributes) = 'object'`),
    check('catalog_variants_price_check', sql`price_cents >= 0`),
    // R-CAT-02: la combinación de atributos es única por producto.
    unique('catalog_variants_product_attributes_key').on(t.productId, t.attributes),
    index('catalog_variants_attributes_idx').using('gin', t.attributes.op('jsonb_path_ops')),
    index('catalog_variants_product_idx').on(t.productId),
  ],
);

export const catalogProductImages = pgTable(
  'catalog_product_images',
  {
    id: idColumn(),
    productId: uuid('product_id')
      .notNull()
      .references(() => catalogProducts.id, { onDelete: 'cascade' }),
    assetId: uuid('asset_id').notNull(),
    /** La 0 es la principal. */
    position: integer('position').notNull(),
    altText: text('alt_text').notNull().default(''),
  },
  (t) => [unique('catalog_product_images_position_key').on(t.productId, t.position)],
);
