import { createTestDatabase, type TestDatabase } from '@estrella/api/db/testing';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '@estrella/contracts';
import type { INestApplication, ModuleMetadata, Provider } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import supertest from 'supertest';
import { inject } from 'vitest';
import { ApiPlatformModule } from '../src/lib/api-platform.module';
import { configureApp } from '../src/lib/app/configure-app';
import { FakeClock } from '../src/lib/clock/clock';
import { AppConfig, loadConfig } from '../src/lib/config/config';
import { MailpitClient, type MailpitAddress } from './mailpit';

declare module 'vitest' {
  export interface ProvidedContext {
    /** Lo publica mailpit-global-setup.ts. */
    estrellaMailpit: MailpitAddress;
  }
}

export { MailpitClient } from './mailpit';
export type { MailpitAddress, MailpitMessage } from './mailpit';

/** Configuración de test: base propia, Mailpit de Testcontainers y secretos de ejemplo. */
export function testConfig(overrides: Record<string, string> = {}): AppConfig {
  const mailpit = inject('estrellaMailpit');
  return loadConfig({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    DATABASE_URL: 'postgres://sin-base@localhost/sin-base',
    EMAIL_FROM: 'La Estrella Mística (ejemplo) <no-responder@example.com>',
    SMTP_HOST: mailpit.smtpHost,
    SMTP_PORT: String(mailpit.smtpPort),
    AUTH_SECRET: 'secreto-de-test-que-no-es-real-0123456789',
    TOTP_ENC_KEY: Buffer.alloc(32, 7).toString('base64'),
    ...overrides,
  });
}

/** Cliente HTTP con cookies y CSRF: los métodos que modifican estado mandan el header solos. */
export class TestClient {
  private csrfToken: string | null = null;

  constructor(readonly agent: ReturnType<typeof supertest.agent>) {}

  /** Pide el token CSRF (`GET auth/csrf`) y lo guarda para los próximos pedidos. */
  async fetchCsrf(): Promise<string> {
    const response = await this.agent.get('/api/v1/auth/csrf').expect(204);
    const cookies = ([] as string[]).concat(response.headers['set-cookie'] ?? []);
    const cookie = cookies.find((value) => value.startsWith(`${CSRF_COOKIE_NAME}=`));
    if (!cookie) throw new Error('auth/csrf no dejó la cookie');
    this.csrfToken = decodeURIComponent(cookie.split(';')[0]!.split('=')[1]!);
    return this.csrfToken;
  }

  get(path: string) {
    return this.agent.get(`/api/v1/${path}`);
  }

  private withCsrf(request: supertest.Test, csrf: boolean) {
    return csrf && this.csrfToken ? request.set(CSRF_HEADER_NAME, this.csrfToken) : request;
  }

  post(path: string, body?: object, { csrf = true } = {}) {
    return this.withCsrf(this.agent.post(`/api/v1/${path}`), csrf).send(body);
  }

  patch(path: string, body?: object, { csrf = true } = {}) {
    return this.withCsrf(this.agent.patch(`/api/v1/${path}`), csrf).send(body);
  }

  put(path: string, body?: object, { csrf = true } = {}) {
    return this.withCsrf(this.agent.put(`/api/v1/${path}`), csrf).send(body);
  }

  delete(path: string, { csrf = true } = {}) {
    return this.withCsrf(this.agent.delete(`/api/v1/${path}`), csrf);
  }
}

export interface TestApp {
  app: INestApplication;
  config: AppConfig;
  clock: FakeClock;
  database: TestDatabase;
  mail: MailpitClient;
  /** Un cliente nuevo (otro navegador, sin cookies), con el CSRF ya pedido. */
  client(): Promise<TestClient>;
  close(): Promise<void>;
}

export interface TestAppOptions {
  imports: ModuleMetadata['imports'];
  providers?: Provider[];
  /** Reemplazos de providers (`[Clase, instancia]`). */
  overrides?: [unknown, unknown][];
  env?: Record<string, string>;
}

/**
 * Arma la API para un archivo de test de integración: la plataforma con una base propia
 * (copia de la template migrada), el Mailpit de Testcontainers y un `FakeClock`.
 */
export async function createTestApp(options: TestAppOptions): Promise<TestApp> {
  const database = await createTestDatabase();
  const config = testConfig({ DATABASE_URL: database.url, ...options.env });
  const clock = new FakeClock();
  let builder = Test.createTestingModule({
    imports: [ApiPlatformModule.forRoot({ config, clock }), ...(options.imports ?? [])],
    providers: options.providers ?? [],
  });
  for (const [token, value] of options.overrides ?? []) {
    builder = builder.overrideProvider(token).useValue(value);
  }
  const moduleRef = await builder.compile();
  const app = configureApp(moduleRef.createNestApplication({ bufferLogs: true }));
  await app.init();
  const mail = new MailpitClient(inject('estrellaMailpit').apiUrl);

  return {
    app,
    config,
    clock,
    database,
    mail,
    async client() {
      const client = new TestClient(supertest.agent(app.getHttpServer()));
      await client.fetchCsrf();
      return client;
    },
    async close() {
      await app.close();
      await database.drop();
    },
  };
}
