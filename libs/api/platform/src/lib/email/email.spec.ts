import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { auditChanges } from '../audit/audit.service';
import { loadConfig } from '../config/config';
import { EmailDeliveryError, ResendEmailSender } from './email-sender';
import { adminLoginCodeEmail, emailVerificationEmail, passwordResetEmail } from './templates';

describe('D9: plantillas en es-AR', () => {
  it('cada email lleva el código en el texto y en el HTML, y escapa el nombre', () => {
    const verification = emailVerificationEmail('ejemplo@example.com', '<Ana>', '123456', 15);
    expect(verification.subject).toContain('123456');
    expect(verification.text).toContain('Código: 123456');
    expect(verification.html).toContain('123456');
    expect(verification.html).toContain('&#60;Ana&#62;');
    expect(verification.html).toContain('lang="es-AR"');
    expect(adminLoginCodeEmail('a@example.com', '654321', 15).text).toContain(
      'Vence en 15 minutos',
    );
    expect(passwordResetEmail('a@example.com', '111222', 15).text).toContain(
      'se cierran tus sesiones',
    );
  });
});

describe('D9: ResendEmailSender contra un servidor HTTP falso local (nunca la red)', () => {
  let server: Server;
  let baseUrl: string;
  const received: { path?: string; auth?: string; body?: unknown }[] = [];
  let status = 200;

  beforeAll(async () => {
    server = createServer((request: IncomingMessage, response) => {
      let data = '';
      request.on('data', (chunk) => (data += chunk));
      request.on('end', () => {
        received.push({
          path: request.url,
          auth: request.headers.authorization,
          body: JSON.parse(data),
        });
        response.writeHead(status, { 'Content-Type': 'application/json' }).end('{"id":"ejemplo"}');
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  function sender() {
    return new ResendEmailSender(
      loadConfig({
        DATABASE_URL: 'postgres://sin-base@localhost/sin-base',
        EMAIL_FROM: 'Ejemplo <no-responder@example.com>',
        EMAIL_TRANSPORT: 'resend',
        RESEND_API_KEY: 're_clave_de_ejemplo',
        RESEND_BASE_URL: baseUrl,
        AUTH_SECRET: 'x'.repeat(32),
        TOTP_ENC_KEY: Buffer.alloc(32, 1).toString('base64'),
      }),
    );
  }

  it('manda POST /emails con la clave y el mensaje', async () => {
    await sender().send({
      to: 'ejemplo@example.com',
      subject: 'Hola',
      text: 'texto',
      html: '<p>html</p>',
    });
    expect(received.at(-1)).toEqual({
      path: '/emails',
      auth: 'Bearer re_clave_de_ejemplo',
      body: {
        from: 'Ejemplo <no-responder@example.com>',
        to: ['ejemplo@example.com'],
        subject: 'Hola',
        text: 'texto',
        html: '<p>html</p>',
      },
    });
  });

  it('si Resend responde un error, falla sin exponer la clave', async () => {
    status = 422;
    const error = await sender()
      .send({ to: 'ejemplo@example.com', subject: 'x', text: 'x', html: 'x' })
      .catch((e: unknown) => e as Error);
    expect(error).toBeInstanceOf(EmailDeliveryError);
    expect(error.message).toBe('Resend respondió 422');
    status = 200;
  });
});

describe('D10: auditoría, cálculo de cambios', () => {
  it('guarda solo los campos que cambiaron', () => {
    expect(
      auditChanges(
        { name: 'A', price: 1, same: true },
        { name: 'B', price: 1, same: true, nuevo: 3 },
      ),
    ).toEqual({
      name: { before: 'A', after: 'B' },
      nuevo: { before: null, after: 3 },
    });
    expect(auditChanges({ a: 1 }, { a: 1 })).toBeNull();
    expect(auditChanges(null, { a: 1 })).toEqual({ a: { before: null, after: 1 } });
  });
});
