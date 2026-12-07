/** DATABASE_URL obligatoria (sale del .env de la raíz; ver `pnpm dev:env`). */
export function requireDatabaseUrl(): string {
  const url = process.env['DATABASE_URL'];
  if (!url) throw new Error('Falta DATABASE_URL. Corré pnpm dev:env y usá los scripts de pnpm.');
  return url;
}

/** Solo localhost: los scripts destructivos no corren contra otra base (D6 del 03B). */
export function assertLocalDatabase(url: string): void {
  const host = new URL(url).hostname;
  if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(host)) {
    throw new Error(`Este script solo corre contra la base local; DATABASE_URL apunta a ${host}.`);
  }
}

/** Corre un script y sale con código 1 si falla. */
export function runScript(main: () => Promise<void>): void {
  main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}
