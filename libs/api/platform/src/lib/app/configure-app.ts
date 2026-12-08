import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { Logger } from 'nestjs-pino';

/** Lo que comparten `apps/api/src/main.ts` y los tests de integración: cookies, prefijo y logs. */
export function configureApp(app: INestApplication): INestApplication {
  app.use(cookieParser());
  app.setGlobalPrefix('api');
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
  return app;
}
