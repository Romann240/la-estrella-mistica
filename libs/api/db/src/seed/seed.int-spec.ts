import { createTestDatabase, type TestDatabase } from '../../testing';
import { seedProducts } from './data';
import { seedExample, seedPerformance } from './seed';

describe('seed de ejemplo (D5)', () => {
  let t: TestDatabase;
  const count = async (sql: string) => Number((await t.pool.query<{ n: string }>(sql)).rows[0]?.n);

  beforeAll(async () => {
    t = await createTestDatabase();
  });
  afterAll(async () => {
    await t.drop();
  });

  it('corrido dos veces no duplica nada', async () => {
    const first = await seedExample(t.pool, { adminEmail: 'admin.ejemplo@example.com' });
    const tables = [
      'catalog_categories',
      'catalog_intentions',
      'catalog_products',
      'catalog_variants',
      'catalog_product_intentions',
      'inventory_stock',
      'inventory_movements',
      'settings_settings',
      'shipping_methods',
      'identity_accounts',
    ];
    const before = await Promise.all(
      tables.map((table) => count(`SELECT count(*) AS n FROM ${table}`)),
    );
    const second = await seedExample(t.pool, { adminEmail: 'ADMIN.ejemplo@example.com' });
    const after = await Promise.all(
      tables.map((table) => count(`SELECT count(*) AS n FROM ${table}`)),
    );
    expect(after).toEqual(before);
    expect(first.admin).toBe('created');
    expect(second.admin).toBe('existing');
  });

  it('carga 24 productos activos, todos "Ejemplo", con 4 destacados y variantes de aroma, color o tamaño', async () => {
    expect(seedProducts).toHaveLength(24);
    expect(await count(`SELECT count(*) AS n FROM catalog_products WHERE active`)).toBe(24);
    expect(
      await count(`SELECT count(*) AS n FROM catalog_products WHERE name NOT LIKE 'Ejemplo%'`),
    ).toBe(0);
    expect(
      await count(`SELECT count(*) AS n FROM catalog_categories WHERE name NOT LIKE 'Ejemplo%'`),
    ).toBe(0);
    const featured = await t.pool.query<{ featured_rank: number }>(
      `SELECT featured_rank FROM catalog_products WHERE featured_rank IS NOT NULL ORDER BY featured_rank`,
    );
    expect(featured.rows.map((row) => row.featured_rank)).toEqual([1, 2, 3, 4]);
    const axes = await t.pool.query<{ axes: string }>(
      `SELECT DISTINCT attribute_axes::text AS axes FROM catalog_products ORDER BY 1`,
    );
    expect(axes.rows.map((row) => row.axes).sort()).toEqual([
      '["Aroma", "Tamaño"]',
      '["Aroma"]',
      '["Color"]',
      '[]',
    ]);
  });

  it('el stock es variado (0, 2 y 15) y R-STOCK-08: se reconstruye sumando movimientos', async () => {
    const levels = await t.pool.query<{ on_hand: number }>(
      `SELECT DISTINCT on_hand FROM inventory_stock ORDER BY 1`,
    );
    expect(levels.rows.map((row) => row.on_hand)).toEqual([0, 2, 15]);
    expect(
      await count(`
        SELECT count(*) AS n FROM inventory_stock s
         WHERE s.on_hand <> coalesce((SELECT sum(delta) FROM inventory_movements m WHERE m.variant_id = s.variant_id), 0)`),
    ).toBe(0);
    expect(
      await count(
        `SELECT count(*) AS n FROM catalog_variants v LEFT JOIN inventory_stock s ON s.variant_id = v.id WHERE s.variant_id IS NULL`,
      ),
    ).toBe(0);
  });

  it('la configuración tiene los valores por defecto y los A VALIDAR en null', async () => {
    const result = await t.pool.query<{ key: string; value: unknown }>(
      `SELECT key, value FROM settings_settings ORDER BY key`,
    );
    expect(Object.fromEntries(result.rows.map((row) => [row.key, row.value]))).toEqual({
      'inventory.low_stock_threshold': 3,
      'inventory.reservation_minutes': 30,
      'store.legal': null,
      'store.name': 'La Estrella Mística',
      'store.whatsapp': null,
    });
    expect(await count(`SELECT count(*) AS n FROM shipping_rates`)).toBe(0);
  });

  it('sin SEED_ADMIN_EMAIL no crea el admin', async () => {
    expect((await seedExample(t.pool, {})).admin).toBe('skipped');
  });

  it('la búsqueda encuentra los productos del seed por atributo', async () => {
    expect(
      await count(
        `SELECT count(*) AS n FROM catalog_products WHERE search_vector @@ websearch_to_tsquery('spanish', immutable_unaccent('sandalo'))`,
      ),
    ).toBe(6);
  });

  it('db:seed:perf agrega 2000 productos y es idempotente', async () => {
    expect(await seedPerformance(t.pool)).toBe(2000);
    expect(await seedPerformance(t.pool)).toBe(0);
    expect(
      await count(`SELECT count(*) AS n FROM catalog_products WHERE slug LIKE 'ejemplo-perf-%'`),
    ).toBe(2000);
  });
});
