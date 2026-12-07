import { PostgreSqlContainer } from '@testcontainers/postgresql';
import type { TestProject } from 'vitest/node';
import { prepareTemplate } from './template';

/**
 * `globalSetup` de los tests de integración (D4 del 03B): un Postgres 18 por proceso de test,
 * con las migraciones aplicadas una sola vez sobre la base template.
 * Uso en vitest.integration.config.mts: `globalSetup: ['<ruta a libs/api/db>/src/testing/global-setup.ts']`.
 */
export default async function setup(project: TestProject) {
  const container = await new PostgreSqlContainer('postgres:18').start();
  const adminUrl = container.getConnectionUri();
  await prepareTemplate(adminUrl);
  project.provide('estrellaPgAdminUrl', adminUrl);
  return async () => {
    await container.stop();
  };
}
