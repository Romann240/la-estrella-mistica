import { Writable } from 'node:stream';
import express from 'express';
import pino from 'pino';
import pinoHttp from 'pino-http';
import supertest from 'supertest';
import { loadConfig } from '../config/config';
import { baseLoggerOptions, httpLoggerOptions, REDACTED } from './logging';

const config = loadConfig({
  NODE_ENV: 'test',
  DATABASE_URL: 'postgres://sin-base@localhost/sin-base',
  EMAIL_FROM: 'Ejemplo <no-responder@example.com>',
  AUTH_SECRET: 'x'.repeat(32),
  TOTP_ENC_KEY: Buffer.alloc(32, 1).toString('base64'),
});

function capture(): { stream: Writable; lines: string[] } {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(String(chunk));
      callback();
    },
  });
  return { stream, lines };
}

const SECRETS = [
  'clave-ultra-secreta',
  '481516',
  'token-de-sesion',
  'em_sid=abc123',
  'Bearer xyz',
  'JBSWY3DP',
  'otp-999',
];

describe('D4: los logs no filtran datos sensibles', () => {
  it('oculta password, code, token, cookie, authorization, totp y secret a cualquier profundidad', () => {
    const { stream, lines } = capture();
    const logger = pino(baseLoggerOptions(config), stream);
    logger.info(
      {
        password: SECRETS[0],
        body: { code: SECRETS[1], nested: { token: SECRETS[2] } },
        headers: { cookie: SECRETS[3], authorization: SECRETS[4] },
        account: { totp: SECRETS[6], profile: { secret: SECRETS[5] } },
        email: 'ejemplo@example.com',
      },
      'pedido de ejemplo',
    );
    const output = lines.join('');
    for (const secret of SECRETS) expect(output).not.toContain(secret);
    expect(output).toContain(REDACTED);
    expect(output).toContain('ejemplo@example.com');
  });

  it('pino-http oculta la cookie y la autorización del pedido, y agrega un requestId', async () => {
    const { stream, lines } = capture();
    const app = express();
    app.use(
      pinoHttp({ ...httpLoggerOptions(config), logger: pino(baseLoggerOptions(config), stream) }),
    );
    app.post('/ingreso', (_req, res) => {
      res.cookie('em_sid', 'token-de-sesion').status(204).end();
    });
    await supertest(app)
      .post('/ingreso')
      .set('Cookie', SECRETS[3]!)
      .set('Authorization', SECRETS[4]!)
      .set('X-XSRF-TOKEN', 'csrf-secreto')
      .set('x-request-id', 'pedido-de-prueba-1')
      .send({ password: SECRETS[0] })
      .expect(204);
    const output = lines.join('');
    for (const secret of [...SECRETS, 'csrf-secreto']) expect(output).not.toContain(secret);
    expect(JSON.parse(lines[0]!).requestId).toBe('pedido-de-prueba-1');
  });
});
