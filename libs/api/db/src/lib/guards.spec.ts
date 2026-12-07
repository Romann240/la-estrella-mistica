import { assertLocalDatabase, isLocalDatabaseUrl } from './guards';

describe('D6: db:reset solo contra la base local', () => {
  it.each([
    'postgres://u:p@localhost:5432/estrella',
    'postgres://u:p@127.0.0.1/estrella',
    'postgres://u:p@[::1]:5432/x',
  ])('%s es local', (url) => {
    expect(isLocalDatabaseUrl(url)).toBe(true);
    expect(() => assertLocalDatabase(url)).not.toThrow();
  });

  it.each([
    'postgres://u:p@db.example.com:5432/estrella',
    'postgres://u:p@10.0.0.5/estrella',
    'postgres://u:p@localhost.example.com/x',
  ])('%s no es local', (url) => {
    expect(isLocalDatabaseUrl(url)).toBe(false);
    expect(() => assertLocalDatabase(url)).toThrow(/solo corre contra la base local/);
  });
});
