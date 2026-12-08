export { assertLocalDatabase } from '../src/lib/guards';

/** DATABASE_URL obligatoria (sale del .env de la raíz; ver `pnpm dev:env`). */
export function requireDatabaseUrl(): string {
  const url = process.env['DATABASE_URL'];
  if (!url) throw new Error('Falta DATABASE_URL. Corré pnpm dev:env y usá los scripts de pnpm.');
  return url;
}

/** Corre un script y sale con código 1 si falla. */
export function runScript(main: () => Promise<void>): void {
  main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}
