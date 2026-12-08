import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { LoggerOptions } from 'pino';
import type { Options as PinoHttpOptions } from 'pino-http';
import type { AppConfig } from '../config/config';

/** Lo que nunca se escribe en los logs (D4 del 04). */
export const SENSITIVE_KEYS = [
  'password',
  'code',
  'token',
  'cookie',
  'authorization',
  'totp',
  'secret',
] as const;

/** Claves que contienen datos sensibles aunque no se llamen igual. */
const EXTRA_KEYS = [
  'newPassword',
  'recoveryCodes',
  'otpauthUri',
  'passwordHash',
  'codeHash',
  'tokenHash',
];

export const REDACTED = '[oculto]';

/** Rutas de pino para cada clave sensible, hasta 4 niveles de profundidad, más los headers HTTP. */
export function redactPaths(): string[] {
  const keys = [...SENSITIVE_KEYS, ...EXTRA_KEYS];
  const paths = keys.flatMap((key) => [key, `*.${key}`, `*.*.${key}`, `*.*.*.${key}`]);
  return [
    ...paths,
    'req.headers.cookie',
    'req.headers.authorization',
    'req.headers["x-xsrf-token"]',
    'res.headers["set-cookie"]',
  ];
}

export function baseLoggerOptions(config: AppConfig): LoggerOptions {
  return {
    level: config.values.LOG_LEVEL,
    redact: { paths: redactPaths(), censor: REDACTED },
  };
}

/** pino-http: JSON con un `requestId` por pedido (el del header `x-request-id` o uno nuevo). */
export function httpLoggerOptions(config: AppConfig): PinoHttpOptions {
  return {
    ...baseLoggerOptions(config),
    genReqId: (request: IncomingMessage) => {
      const header = request.headers['x-request-id'];
      return typeof header === 'string' && /^[\w-]{8,64}$/.test(header) ? header : randomUUID();
    },
    // El id también va arriba de todo, para filtrar los logs de un pedido.
    customProps: (request: IncomingMessage) => ({
      requestId: (request as IncomingMessage & { id?: unknown }).id,
    }),
    ...(config.values.NODE_ENV === 'development'
      ? { transport: { target: 'pino-pretty', options: { singleLine: true, colorize: true } } }
      : {}),
  };
}
