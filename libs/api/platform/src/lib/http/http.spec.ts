import {
  CSRF_COOKIE_NAME,
  CSRF_HEADER_NAME,
  defineEndpoint,
  IdempotencyKeyHeaders,
} from '@estrella/contracts';
import { Controller, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import supertest from 'supertest';
import { z } from 'zod';
import { ApiPlatformModule } from '../api-platform.module';
import { configureApp } from '../app/configure-app';
import { loadConfig } from '../config/config';
import { problem } from '../errors/api-problem';
import { Endpoint, type EndpointInput, implementedEndpoints, Input } from './endpoint';

const echo = defineEndpoint({
  method: 'POST',
  path: 'test/echo/:id',
  summary: 'Prueba de entrada',
  auth: 'public',
  params: z.object({ id: z.uuid() }),
  body: z.strictObject({ name: z.string().min(2) }),
  response: z.object({ id: z.string(), name: z.string() }),
  errors: [],
});
const broken = defineEndpoint({
  method: 'GET',
  path: 'test/broken',
  summary: 'Prueba de salida',
  auth: 'public',
  response: z.object({ ok: z.literal(true) }),
  errors: [],
});
const conflict = defineEndpoint({
  method: 'GET',
  path: 'test/conflict',
  summary: 'Prueba de problem',
  auth: 'public',
  response: z.object({}),
  errors: ['STOCK_VERSION_CONFLICT'],
});
const crash = defineEndpoint({
  method: 'GET',
  path: 'test/crash',
  summary: 'Prueba de error no previsto',
  auth: 'public',
  response: z.object({}),
  errors: [],
});
const idempotent = defineEndpoint({
  method: 'POST',
  path: 'test/idempotent',
  summary: 'Prueba de header',
  auth: 'public',
  headers: IdempotencyKeyHeaders,
  response: null,
  responseKind: 'empty',
  errors: ['IDEMPOTENCY_KEY_MISSING'],
});

@Controller()
class TestController {
  @Endpoint(echo)
  echo(@Input() input: EndpointInput<typeof echo>) {
    return { id: input.params.id, name: input.body.name, extra: 'se descarta' };
  }

  @Endpoint(broken)
  broken() {
    return { ok: 'no' };
  }

  @Endpoint(conflict)
  conflict() {
    throw problem('STOCK_VERSION_CONFLICT', {
      currentOnHand: 7,
      currentReserved: 2,
      currentVersion: 15,
    });
  }

  @Endpoint(crash)
  crash() {
    throw new Error('detalle interno secreto');
  }

  @Endpoint(idempotent)
  idempotent(): void {
    // sin cuerpo
  }
}

const ID = '0193a1b2-0000-7000-8000-000000000001';

describe('plataforma HTTP (D2, D3 y D7)', () => {
  let app: INestApplication;
  let agent: ReturnType<typeof supertest.agent>;
  let csrf: string;

  beforeAll(async () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL: 'postgres://sin-base@localhost/sin-base',
      EMAIL_FROM: 'Ejemplo <no-responder@example.com>',
      AUTH_SECRET: 'x'.repeat(32),
      TOTP_ENC_KEY: Buffer.alloc(32, 1).toString('base64'),
    });
    const moduleRef = await Test.createTestingModule({
      imports: [ApiPlatformModule.forRoot({ config })],
      controllers: [TestController],
    }).compile();
    app = configureApp(moduleRef.createNestApplication({ bufferLogs: true }));
    await app.init();
    agent = supertest.agent(app.getHttpServer());
    const response = await agent.get('/api/v1/auth/csrf').expect(204);
    const cookie = ([] as string[])
      .concat(response.headers['set-cookie'] ?? [])
      .find((c) => c.startsWith(CSRF_COOKIE_NAME));
    expect(cookie).toBeDefined();
    expect(cookie).not.toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    csrf = cookie!.split(';')[0]!.split('=')[1]!;
  });

  afterAll(async () => {
    await app.close();
  });

  it('D2: valida la entrada y responde solo lo del contrato', async () => {
    const response = await agent
      .post(`/api/v1/test/echo/${ID}`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ name: 'Ana' })
      .expect(200);
    expect(response.body).toEqual({ id: ID, name: 'Ana' });
  });

  it('D2 y D3: una entrada inválida es VALIDATION_FAILED con errores por campo', async () => {
    const response = await agent
      .post('/api/v1/test/echo/no-es-uuid')
      .set(CSRF_HEADER_NAME, csrf)
      .send({ name: 'A', sobra: 1 })
      .expect(400);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(response.body).toMatchObject({
      type: 'about:blank',
      status: 400,
      code: 'VALIDATION_FAILED',
    });
    expect(response.body.errors.map((e: { path: string }) => e.path)).toEqual(['id']);
  });

  it('D2: una respuesta fuera de contrato es un 500 (fuera de producción)', async () => {
    const response = await agent.get('/api/v1/test/broken').expect(500);
    expect(response.body.code).toBe('INTERNAL_ERROR');
  });

  it('D3: un ApiProblem sale con su estado, su code y sus campos extra', async () => {
    const response = await agent.get('/api/v1/test/conflict').expect(409);
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Conflicto',
      status: 409,
      code: 'STOCK_VERSION_CONFLICT',
      currentOnHand: 7,
      currentReserved: 2,
      currentVersion: 15,
    });
  });

  it('D3: lo no previsto es 500 INTERNAL_ERROR sin stack ni detalle', async () => {
    const response = await agent.get('/api/v1/test/crash').expect(500);
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Error interno',
      status: 500,
      code: 'INTERNAL_ERROR',
    });
    expect(JSON.stringify(response.body)).not.toContain('secreto');
  });

  it('D3: una ruta que no existe es NOT_FOUND en problem+json', async () => {
    const response = await agent.get('/api/v1/no-existe').expect(404);
    expect(response.body.code).toBe('NOT_FOUND');
  });

  it('R-AUTH-06: sin el header CSRF o con otro valor, 403 CSRF_INVALID', async () => {
    const missing = await agent.post(`/api/v1/test/echo/${ID}`).send({ name: 'Ana' }).expect(403);
    expect(missing.body.code).toBe('CSRF_INVALID');
    const wrong = await agent
      .post(`/api/v1/test/echo/${ID}`)
      .set(CSRF_HEADER_NAME, 'otro')
      .send({ name: 'Ana' })
      .expect(403);
    expect(wrong.body.code).toBe('CSRF_INVALID');
    // Sin la cookie (otro navegador) tampoco alcanza con el header.
    await supertest(app.getHttpServer())
      .post(`/api/v1/test/echo/${ID}`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ name: 'Ana' })
      .expect(403);
  });

  it('R-ORDER-08: sin Idempotency-Key responde IDEMPOTENCY_KEY_MISSING', async () => {
    const response = await agent
      .post('/api/v1/test/idempotent')
      .set(CSRF_HEADER_NAME, csrf)
      .expect(400);
    expect(response.body.code).toBe('IDEMPOTENCY_KEY_MISSING');
    await agent
      .post('/api/v1/test/idempotent')
      .set(CSRF_HEADER_NAME, csrf)
      .set('Idempotency-Key', 'clave-de-ejemplo')
      .expect(204);
  });

  it('el health sigue en /api/health', async () => {
    expect((await agent.get('/api/health').expect(200)).body).toEqual({ status: 'ok' });
  });

  it('D2: el decorador registra los endpoints implementados', () => {
    expect(implementedEndpoints().has(echo)).toBe(true);
  });
});
