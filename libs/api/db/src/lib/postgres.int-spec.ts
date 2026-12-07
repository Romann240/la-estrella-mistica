import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';

describe('Postgres 18 con Testcontainers', () => {
  let container: StartedPostgreSqlContainer;

  beforeAll(async () => {
    container = await new PostgreSqlContainer('postgres:18').start();
  });

  afterAll(async () => {
    await container?.stop();
  });

  // Sin driver a propósito: el driver de Postgres se elige en el 03B junto con Drizzle.
  const psql = async (sql: string): Promise<string> => {
    const result = await container.exec([
      'psql',
      '-U',
      container.getUsername(),
      '-d',
      container.getDatabase(),
      '-tAc',
      sql,
    ]);
    expect(result.exitCode).toBe(0);
    return result.stdout.trim();
  };

  it('responde a select 1', async () => {
    expect(await psql('select 1')).toBe('1');
  });

  it('es Postgres 18 o posterior', async () => {
    expect(Number(await psql('show server_version_num'))).toBeGreaterThanOrEqual(180000);
  });
});
