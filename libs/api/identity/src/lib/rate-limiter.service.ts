import { DATABASE, type Database } from '@estrella/api/db';
import { Clock, problem } from '@estrella/api/platform';
import type { AuthAttemptScope } from '@estrella/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gte, sql } from 'drizzle-orm';
import { identityAuthAttempts } from '../schema';
import { AUTH_LIMITS } from './limits';

export interface AttemptKey {
  /** Email en minúsculas, id de cuenta o token hasheado. */
  subject: string;
  ip: string | null;
}

/** Límite de intentos en Postgres (R-AUTH-08). */
@Injectable()
export class RateLimiter {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly clock: Clock,
  ) {}

  /** Falla con `RATE_LIMITED` (y cuánto esperar) si la clave pasó el límite de la ventana. */
  async check(scope: AuthAttemptScope, key: AttemptKey): Promise<void> {
    const limit = AUTH_LIMITS[scope];
    const since = new Date(this.clock.now().getTime() - limit.windowMinutes * 60_000).toISOString();
    const counted = (column: 'subject' | 'ip', value: string, max: number) =>
      this.db
        .select({
          count: sql<number>`count(*)::int`,
          oldest: sql<string | null>`min(${identityAuthAttempts.createdAt})`,
        })
        .from(identityAuthAttempts)
        .where(
          and(
            eq(identityAuthAttempts.scope, scope),
            column === 'subject'
              ? eq(identityAuthAttempts.subject, value)
              : eq(identityAuthAttempts.ip, value),
            gte(identityAuthAttempts.createdAt, since),
            limit.counts === 'failures' ? eq(identityAuthAttempts.succeeded, false) : undefined,
          ),
        )
        .then(([row]) => ({ ...row, max }));

    const checks = [counted('subject', key.subject, limit.perSubject)];
    if (key.ip) checks.push(counted('ip', key.ip, limit.perIp));
    for (const result of await Promise.all(checks)) {
      if (result.count !== undefined && result.count >= result.max) {
        const oldest = result.oldest
          ? new Date(result.oldest).getTime()
          : this.clock.now().getTime();
        const retryAfterMs = oldest + limit.windowMinutes * 60_000 - this.clock.now().getTime();
        throw problem('RATE_LIMITED', {
          retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
        });
      }
    }
  }

  async record(scope: AuthAttemptScope, key: AttemptKey, succeeded: boolean): Promise<void> {
    await this.db.insert(identityAuthAttempts).values({
      scope,
      subject: key.subject,
      ip: key.ip,
      succeeded,
      createdAt: this.clock.now().toISOString(),
    });
  }
}
