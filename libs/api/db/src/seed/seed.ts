import { parseSettingValue, settingKeys } from '@estrella/contracts';
import type { Pool, PoolClient } from 'pg';
import {
  seedCategories,
  seedIntentions,
  seedProducts,
  seedSettings,
  seedShippingMethods,
} from './data';

/**
 * Seed de ejemplo idempotente (D5 del 03B): todo es `INSERT … ON CONFLICT DO NOTHING` sobre
 * claves naturales, así correrlo dos veces no duplica y no pisa lo que se editó desde el panel.
 * Está en SQL para no importar los esquemas de los módulos (decisión del 03B).
 */
export interface SeedOptions {
  /** Email del admin inicial (`SEED_ADMIN_EMAIL`). Sin email, no se crea. */
  adminEmail?: string | null;
}

export interface SeedSummary {
  categories: number;
  intentions: number;
  products: number;
  variants: number;
  admin: 'created' | 'existing' | 'skipped';
}

async function inTransaction<T>(pool: Pool, run: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await run(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function seedExample(pool: Pool, options: SeedOptions = {}): Promise<SeedSummary> {
  return inTransaction(pool, async (client) => {
    for (const key of settingKeys) {
      const value = parseSettingValue(key, seedSettings[key]);
      await client.query(
        `INSERT INTO settings_settings (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO NOTHING`,
        [key, JSON.stringify(value)],
      );
    }

    for (const method of seedShippingMethods) {
      await client.query(
        `INSERT INTO shipping_methods (kind, name, position, active) VALUES ($1, $2, $3, $4)
         ON CONFLICT (kind) DO NOTHING`,
        [method.kind, method.name, method.position, method.active],
      );
    }

    for (const table of ['catalog_categories', 'catalog_intentions'] as const) {
      const rows = table === 'catalog_categories' ? seedCategories : seedIntentions;
      for (const row of rows) {
        await client.query(
          `INSERT INTO ${table} (slug, name, position) VALUES ($1, $2, $3) ON CONFLICT (slug) DO NOTHING`,
          [row.slug, row.name, row.position],
        );
      }
    }

    for (const product of seedProducts) {
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO catalog_products
           (slug, name, category_id, description, usage_instructions, safety_warnings, attribute_axes,
            pickup_only, featured_rank, active)
         SELECT $1, $2, c.id, $4, $5, $6, $7::jsonb, $8, $9, true
           FROM catalog_categories c WHERE c.slug = $3
         ON CONFLICT (slug) DO NOTHING
         RETURNING id`,
        [
          product.slug,
          product.name,
          product.categorySlug,
          product.description,
          product.usageInstructions,
          product.safetyWarnings,
          JSON.stringify(product.attributeAxes),
          product.pickupOnly,
          product.featuredRank,
        ],
      );
      // Si el producto ya existía, no se toca nada más (ni variantes ni stock).
      const productId = inserted.rows[0]?.id;
      if (!productId) continue;

      await client.query(
        `INSERT INTO catalog_product_intentions (product_id, intention_id)
         SELECT $1, i.id FROM catalog_intentions i WHERE i.slug = ANY($2::text[])
         ON CONFLICT DO NOTHING`,
        [productId, product.intentionSlugs],
      );

      for (const variant of product.variants) {
        const variantRow = await client.query<{ id: string }>(
          `INSERT INTO catalog_variants (product_id, sku, attributes, price_cents, position)
           VALUES ($1, $2, $3::jsonb, $4, $5)
           ON CONFLICT (sku) DO NOTHING
           RETURNING id`,
          [
            productId,
            variant.sku,
            JSON.stringify(variant.attributes),
            variant.priceCents,
            variant.position,
          ],
        );
        const variantId = variantRow.rows[0]?.id;
        if (!variantId) continue;
        // R-STOCK-02: una fila de stock por variante. R-STOCK-08: el stock inicial es un movimiento.
        await client.query(`INSERT INTO inventory_stock (variant_id, on_hand) VALUES ($1, $2)`, [
          variantId,
          variant.onHand,
        ]);
        if (variant.onHand > 0) {
          await client.query(
            `INSERT INTO inventory_movements
               (variant_id, reason, quantity_before, quantity_after, delta, actor_type, note)
             VALUES ($1, 'adjustment', 0, $2, $2, 'system', 'Seed de ejemplo')`,
            [variantId, variant.onHand],
          );
        }
      }
    }

    let admin: SeedSummary['admin'] = 'skipped';
    const adminEmail = options.adminEmail?.trim();
    if (adminEmail) {
      const created = await client.query(
        `INSERT INTO identity_accounts (kind, email, email_verified_at) VALUES ('admin', $1, now())
         ON CONFLICT (kind, lower(email)) WHERE deleted_at IS NULL DO NOTHING
         RETURNING id`,
        [adminEmail],
      );
      admin = created.rowCount ? 'created' : 'existing';
    }

    return {
      categories: seedCategories.length,
      intentions: seedIntentions.length,
      products: seedProducts.length,
      variants: seedProducts.reduce((total, product) => total + product.variants.length, 0),
      admin,
    };
  });
}

/** Palabras para que la búsqueda del 05 tenga con qué trabajar (con y sin tilde). */
const PERF_WORDS = [
  'Lavánda',
  'Sándalo',
  'Mirra',
  'Rosa',
  'Luna',
  'Sol',
  'Estrella',
  'Ámbar',
  'Jazmín',
  'Canela',
];

/**
 * `pnpm db:seed:perf`: 2000 productos de ejemplo para las pruebas de búsqueda del 05.
 * Corre después del seed base (usa sus categorías) y también es idempotente.
 */
export async function seedPerformance(pool: Pool, count = 2000): Promise<number> {
  return inTransaction(pool, async (client) => {
    const result = await client.query(
      `WITH words AS (SELECT $2::text[] AS w),
            categories AS (SELECT array_agg(id ORDER BY position) AS ids FROM catalog_categories WHERE slug LIKE 'ejemplo-%'),
            products AS (
              INSERT INTO catalog_products (slug, name, category_id, description, active)
              SELECT format('ejemplo-perf-%s', lpad(n::text, 4, '0')),
                     format('Ejemplo · %s %s %s', w[1 + n % array_length(w, 1)], w[1 + (n / 7) % array_length(w, 1)], lpad(n::text, 4, '0')),
                     ids[1 + n % array_length(ids, 1)],
                     format('Ejemplo · Producto de prueba de carga con %s.', lower(w[1 + (n / 3) % array_length(w, 1)])),
                     true
                FROM generate_series(1, $1::int) AS n, words, categories
              ON CONFLICT (slug) DO NOTHING
              RETURNING id, slug
            ),
            variants AS (
              INSERT INTO catalog_variants (product_id, sku, price_cents)
              SELECT id, upper(replace(slug, 'ejemplo-perf-', 'EJ-PERF-')), 500000 FROM products
              RETURNING id
            )
       INSERT INTO inventory_stock (variant_id, on_hand) SELECT id, 0 FROM variants`,
      [count, PERF_WORDS],
    );
    return result.rowCount ?? 0;
  });
}
