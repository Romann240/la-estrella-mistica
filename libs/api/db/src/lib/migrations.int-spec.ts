import { databaseEnums } from '@estrella/contracts';
import { createTestDatabase, type TestDatabase } from '../../testing';
import { runMigrations } from './migrate';

describe('migraciones', () => {
  let t: TestDatabase;

  beforeAll(async () => {
    t = await createTestDatabase();
  });
  afterAll(async () => {
    await t.drop();
  });

  it('aplican desde cero: 30 tablas, la vista y las 4 migraciones registradas', async () => {
    const tables = await t.pool.query<{ count: string }>(
      `SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`,
    );
    expect(Number(tables.rows[0]?.count)).toBe(30);
    const view = await t.pool.query(
      `SELECT 1 FROM pg_views WHERE viewname = 'inventory_availability_v'`,
    );
    expect(view.rowCount).toBe(1);
    const applied = await t.pool.query<{ count: string }>(
      `SELECT count(*) FROM drizzle.__drizzle_migrations`,
    );
    expect(Number(applied.rows[0]?.count)).toBe(4);
  });

  it('volver a migrar no hace nada', async () => {
    await runMigrations(t.db);
    const applied = await t.pool.query<{ count: string }>(
      `SELECT count(*) FROM drizzle.__drizzle_migrations`,
    );
    expect(Number(applied.rows[0]?.count)).toBe(4);
  });

  it('ADR 0004: los enums de Postgres son los de libs/contracts, en el mismo orden', async () => {
    const result = await t.pool.query<{ name: string; labels: string[] }>(`
      SELECT t.typname AS name, array_agg(e.enumlabel::text ORDER BY e.enumsortorder) AS labels
        FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid
        JOIN pg_namespace n ON n.oid = t.typnamespace
       WHERE n.nspname = 'public'
       GROUP BY t.typname`);
    const inDatabase = Object.fromEntries(result.rows.map((row) => [row.name, row.labels]));
    const inContracts = Object.fromEntries(
      Object.entries(databaseEnums).map(([name, schema]) => [name, [...schema.options]]),
    );
    expect(inDatabase).toEqual(inContracts);
  });

  it('las extensiones y immutable_unaccent están', async () => {
    const result = await t.pool.query<{ value: string }>(
      `SELECT immutable_unaccent('Lavánda Sándalo') AS value`,
    );
    expect(result.rows[0]?.value).toBe('Lavanda Sandalo');
    const extensions = await t.pool.query<{ extname: string }>(
      `SELECT extname FROM pg_extension WHERE extname IN ('unaccent', 'pg_trgm') ORDER BY extname`,
    );
    expect(extensions.rows.map((row) => row.extname)).toEqual(['pg_trgm', 'unaccent']);
  });
});
