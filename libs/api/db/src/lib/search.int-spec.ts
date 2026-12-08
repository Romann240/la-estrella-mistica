import { createTestDatabase, type TestDatabase } from '../../testing';

describe('búsqueda del catálogo (R-CAT-08)', () => {
  let t: TestDatabase;
  const category = '0193a1b2-0000-7000-8000-00000000ca01';

  beforeAll(async () => {
    t = await createTestDatabase();
    await t.pool.query(`
      INSERT INTO catalog_categories (id, slug, name) VALUES ('${category}', 'sahumerios-ejemplo', 'Sahumerios ejemplo');
      INSERT INTO catalog_products (id, slug, name, category_id, description) VALUES
        ('0193a1b2-0000-7000-8000-00000000b001', 'vela-lavanda', 'Vela ejemplo de Lavánda', '${category}', 'Ejemplo · Vela.'),
        ('0193a1b2-0000-7000-8000-00000000b002', 'esencia-ejemplo', 'Esencia ejemplo', '${category}', 'Ejemplo · Esencia.'),
        ('0193a1b2-0000-7000-8000-00000000b003', 'otro-ejemplo', 'Otro ejemplo', '${category}', 'Ejemplo · Sin aroma.');
      INSERT INTO catalog_variants (product_id, sku, attributes, price_cents) VALUES
        ('0193a1b2-0000-7000-8000-00000000b002', 'EJ-1', '{"Aroma":"Lavánda"}', 100000),
        ('0193a1b2-0000-7000-8000-00000000b002', 'EJ-2', '{"Aroma":"Sándalo"}', 100000);
    `);
  });
  afterAll(async () => {
    await t.drop();
  });

  async function search(term: string): Promise<string[]> {
    const result = await t.pool.query<{ slug: string }>(
      `SELECT slug FROM catalog_products
        WHERE search_vector @@ websearch_to_tsquery('spanish', immutable_unaccent($1))
        ORDER BY ts_rank(search_vector, websearch_to_tsquery('spanish', immutable_unaccent($1))) DESC, slug`,
      [term],
    );
    return result.rows.map((row) => row.slug);
  }

  it('encuentra "lavanda" en "Lavánda", por nombre y por atributo de una variante', async () => {
    expect(await search('lavanda')).toEqual(['vela-lavanda', 'esencia-ejemplo']);
    expect(await search('LAVÁNDA')).toEqual(['vela-lavanda', 'esencia-ejemplo']);
  });

  it('el nombre pesa más que los atributos (A sobre B)', async () => {
    expect((await search('lavanda'))[0]).toBe('vela-lavanda');
  });

  it('busca por la categoría y sigue al día si la categoría cambia de nombre', async () => {
    expect(await search('sahumerios')).toHaveLength(3);
    await t.pool.query(`UPDATE catalog_categories SET name = 'Velas ejemplo' WHERE id = $1`, [
      category,
    ]);
    expect(await search('sahumerios')).toEqual([]);
    expect(await search('velas')).toHaveLength(3);
  });

  it('los atributos de variantes inactivas no cuentan', async () => {
    await t.pool.query(`UPDATE catalog_variants SET active = false WHERE sku = 'EJ-2'`);
    expect(await search('sandalo')).toEqual([]);
    await t.pool.query(`UPDATE catalog_variants SET active = true WHERE sku = 'EJ-2'`);
    expect(await search('sandalo')).toEqual(['esencia-ejemplo']);
  });

  it('la descripción también cuenta (peso C)', async () => {
    expect(await search('aroma')).toEqual(['otro-ejemplo']);
  });
});
