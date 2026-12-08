import { DATABASE, type Database, type Executor } from '@estrella/api/db';
import { Clock } from '@estrella/api/platform';
import type { AccountKind } from '@estrella/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { identitySessions } from '../schema';
import { generateSessionToken, hashSessionToken } from './crypto';
import { ADMIN_SESSION_HOURS, CUSTOMER_SESSION_DAYS } from './limits';

export interface SessionInfo {
  sessionId: string;
  accountId: string;
  kind: AccountKind;
  expiresAt: Date;
}

/** Duración de la sesión según el tipo de cuenta (R-AUTH-03 y R-AUTH-05). */
export function sessionDurationMs(kind: AccountKind): number {
  return kind === 'customer' ? CUSTOMER_SESSION_DAYS * 86_400_000 : ADMIN_SESSION_HOURS * 3_600_000;
}

/** Sesiones en Postgres con el hash del id (R-AUTH-07, ADR 0007). */
@Injectable()
export class SessionsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly clock: Clock,
  ) {}

  /** Abre una sesión. Devuelve el id en claro, que solo viaja en la cookie. */
  async create(
    accountId: string,
    kind: AccountKind,
    meta: { ip: string | null; userAgent: string | null },
    executor: Executor = this.db,
  ): Promise<{ token: string; expiresAt: Date }> {
    const now = this.clock.now();
    const token = generateSessionToken();
    const expiresAt = new Date(now.getTime() + sessionDurationMs(kind));
    await executor.insert(identitySessions).values({
      accountId,
      kind,
      tokenHash: hashSessionToken(token),
      expiresAt: expiresAt.toISOString(),
      lastSeenAt: now.toISOString(),
      ip: meta.ip,
      userAgent: meta.userAgent?.slice(0, 500) ?? null,
      createdAt: now.toISOString(),
    });
    return { token, expiresAt };
  }

  /**
   * La sesión vigente de ese token y ese tipo, o null. La del cliente se desliza: cada uso
   * la extiende 30 días (R-AUTH-03). La del admin vence a las 12 horas, fijas (R-AUTH-05).
   */
  async resolve(token: string, kind: AccountKind): Promise<SessionInfo | null> {
    const now = this.clock.now();
    const [session] = await this.db
      .select()
      .from(identitySessions)
      .where(
        and(
          eq(identitySessions.tokenHash, hashSessionToken(token)),
          eq(identitySessions.kind, kind),
          isNull(identitySessions.revokedAt),
          gt(identitySessions.expiresAt, now.toISOString()),
        ),
      )
      .limit(1);
    if (!session) return null;

    let expiresAt = new Date(session.expiresAt);
    if (kind === 'customer') {
      expiresAt = new Date(now.getTime() + sessionDurationMs('customer'));
      await this.db
        .update(identitySessions)
        .set({ expiresAt: expiresAt.toISOString(), lastSeenAt: now.toISOString() })
        .where(eq(identitySessions.id, session.id));
    }
    return { sessionId: session.id, accountId: session.accountId, kind, expiresAt };
  }

  async revoke(sessionId: string): Promise<void> {
    await this.db
      .update(identitySessions)
      .set({ revokedAt: this.clock.now().toISOString() })
      .where(and(eq(identitySessions.id, sessionId), isNull(identitySessions.revokedAt)));
  }

  /** Cierra todas las sesiones de una cuenta (recuperación de contraseña, baja, reset del TOTP). */
  async revokeAll(accountId: string, executor: Executor = this.db): Promise<void> {
    await executor
      .update(identitySessions)
      .set({ revokedAt: this.clock.now().toISOString() })
      .where(and(eq(identitySessions.accountId, accountId), isNull(identitySessions.revokedAt)));
  }
}
