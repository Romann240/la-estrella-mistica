import { createDatabase, createPool, DATABASE, DATABASE_POOL } from '@estrella/api/db';
import {
  type DynamicModule,
  Global,
  Inject,
  Injectable,
  Module,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import type { Pool } from 'pg';
import { AuditService } from './audit/audit.service';
import { Clock, SystemClock } from './clock/clock';
import { AppConfig, loadConfig } from './config/config';
import { createEmailSender, EmailSender } from './email/email-sender';
import { ProblemFilter } from './errors/problem.filter';
import { HealthController } from './health/health.controller';
import { CsrfController, CsrfGuard } from './http/csrf';
import { httpLoggerOptions } from './logging/logging';

export interface PlatformOptions {
  /** Configuración ya armada (tests). Por defecto se valida el entorno al arrancar (D1). */
  config?: AppConfig;
  /** Reloj (tests: `FakeClock`). */
  clock?: Clock;
  /** Envío de emails (tests: el SMTP del Mailpit de Testcontainers). */
  emailSender?: EmailSender;
}

@Injectable()
class PoolLifecycle implements OnApplicationShutdown {
  constructor(@Inject(DATABASE_POOL) private readonly pool: Pool) {}

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}

/**
 * Plataforma que usan todos los módulos (04): configuración, reloj, base, emails, auditoría,
 * errores `problem+json`, CSRF, logs y el health. Es global: los módulos inyectan sus
 * servicios sin importarla.
 */
@Global()
@Module({})
export class ApiPlatformModule {
  static forRoot(options: PlatformOptions = {}): DynamicModule {
    let config: AppConfig | undefined;
    // Se valida al construir la app, no al importar el archivo.
    const getConfig = () => (config ??= options.config ?? loadConfig());
    const configProvider = { provide: AppConfig, useFactory: getConfig };

    return {
      module: ApiPlatformModule,
      global: true,
      imports: [
        LoggerModule.forRootAsync({
          providers: [configProvider],
          inject: [AppConfig],
          useFactory: (appConfig: AppConfig) => ({ pinoHttp: httpLoggerOptions(appConfig) }),
        }),
      ],
      controllers: [HealthController, CsrfController],
      providers: [
        configProvider,
        { provide: Clock, useFactory: () => options.clock ?? new SystemClock() },
        {
          provide: DATABASE_POOL,
          inject: [AppConfig],
          useFactory: (appConfig: AppConfig) =>
            createPool(appConfig.values.DATABASE_URL, { max: 10 }),
        },
        {
          provide: DATABASE,
          inject: [DATABASE_POOL],
          useFactory: (pool: Pool) => createDatabase(pool),
        },
        {
          provide: EmailSender,
          inject: [AppConfig],
          useFactory: (appConfig: AppConfig) => options.emailSender ?? createEmailSender(appConfig),
        },
        AuditService,
        PoolLifecycle,
        { provide: APP_FILTER, useClass: ProblemFilter },
        { provide: APP_GUARD, useClass: CsrfGuard },
      ],
      exports: [AppConfig, Clock, DATABASE_POOL, DATABASE, EmailSender, AuditService],
    };
  }
}
