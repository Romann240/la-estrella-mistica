import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { Database } from './client';

/** Raíz del monorepo (la carpeta con nx.json), buscando hacia arriba desde `from`. */
export function findWorkspaceRoot(from: string = process.cwd()): string {
  let current = from;
  while (!existsSync(join(current, 'nx.json'))) {
    const parent = dirname(current);
    if (parent === current) throw new Error(`No encontré nx.json desde ${from}`);
    current = parent;
  }
  return current;
}

/** Carpeta de las migraciones (generadas y a mano, en el orden del journal). */
export function migrationsFolder(): string {
  return join(findWorkspaceRoot(), 'libs', 'api', 'db', 'migrations');
}

/** Aplica las migraciones pendientes. Nunca se usa `drizzle-kit push` (ADR 0003). */
export async function runMigrations(db: Database): Promise<void> {
  await migrate(db, { migrationsFolder: migrationsFolder() });
}
