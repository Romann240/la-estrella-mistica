import { GenericContainer, Wait } from 'testcontainers';
import type { TestProject } from 'vitest/node';

/**
 * `globalSetup` de los tests de integración que mandan emails: un Mailpit por proceso de test
 * (en la CI no hay Docker Compose). Publica el SMTP y la API HTTP con `provide`.
 */
export default async function setup(project: TestProject) {
  const container = await new GenericContainer('axllent/mailpit:v1.34.1')
    .withExposedPorts(1025, 8025)
    .withWaitStrategy(Wait.forHttp('/readyz', 8025))
    .start();
  project.provide('estrellaMailpit', {
    smtpHost: container.getHost(),
    smtpPort: container.getMappedPort(1025),
    apiUrl: `http://${container.getHost()}:${container.getMappedPort(8025)}`,
  });
  return async () => {
    await container.stop();
  };
}
