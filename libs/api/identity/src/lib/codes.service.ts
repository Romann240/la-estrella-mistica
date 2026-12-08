import { DATABASE, type Database, type Executor } from '@estrella/api/db';
import { AppConfig, Clock, problem } from '@estrella/api/platform';
import type { OneTimeCodePurpose } from '@estrella/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { identityOneTimeCodes } from '../schema';
import { generateCode, hashCode, sameHex } from './crypto';
import { CODE_MAX_ATTEMPTS, CODE_TTL_MINUTES } from './limits';

/**
 * Códigos de un solo uso por email (R-AUTH-02): 6 dígitos, 15 minutos, 5 intentos, guardados
 * con hash. Pedir uno nuevo invalida el anterior.
 */
@Injectable()
export class CodesService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly clock: Clock,
    private readonly config: AppConfig,
  ) {}

  /** Genera un código nuevo e invalida el vigente. Devuelve el código en claro para mandarlo por email. */
  async issue(
    accountId: string,
    purpose: OneTimeCodePurpose,
    executor: Executor = this.db,
  ): Promise<string> {
    const now = this.clock.now();
    const code = generateCode();
    await executor
      .update(identityOneTimeCodes)
      .set({ invalidatedAt: now.toISOString() })
      .where(
        and(
          eq(identityOneTimeCodes.accountId, accountId),
          eq(identityOneTimeCodes.purpose, purpose),
          isNull(identityOneTimeCodes.consumedAt),
          isNull(identityOneTimeCodes.invalidatedAt),
        ),
      );
    await executor.insert(identityOneTimeCodes).values({
      accountId,
      purpose,
      codeHash: hashCode(this.config.values.AUTH_SECRET, code),
      expiresAt: new Date(now.getTime() + CODE_TTL_MINUTES * 60_000).toISOString(),
      createdAt: now.toISOString(),
    });
    return code;
  }

  /** Cuándo se pidió el último código (para la espera del reenvío). */
  async lastIssuedAt(accountId: string, purpose: OneTimeCodePurpose): Promise<Date | null> {
    const [last] = await this.db
      .select({ createdAt: identityOneTimeCodes.createdAt })
      .from(identityOneTimeCodes)
      .where(
        and(
          eq(identityOneTimeCodes.accountId, accountId),
          eq(identityOneTimeCodes.purpose, purpose),
        ),
      )
      .orderBy(desc(identityOneTimeCodes.createdAt))
      .limit(1);
    return last ? new Date(last.createdAt) : null;
  }

  /**
   * Consume el código si es correcto. Si no: `CODE_INVALID` (con los intentos que quedan),
   * `CODE_ATTEMPTS_EXCEEDED` al quinto error o `CODE_EXPIRED` si no hay uno vigente.
   */
  async verify(
    accountId: string,
    purpose: OneTimeCodePurpose,
    code: string,
    executor: Executor = this.db,
  ): Promise<void> {
    const now = this.clock.now();
    const byAccount = and(
      eq(identityOneTimeCodes.accountId, accountId),
      eq(identityOneTimeCodes.purpose, purpose),
    );
    // El vigente es uno solo (índice único parcial). Si no hay, el último dice por qué.
    const [current] = await executor
      .select()
      .from(identityOneTimeCodes)
      .where(
        and(
          byAccount,
          isNull(identityOneTimeCodes.consumedAt),
          isNull(identityOneTimeCodes.invalidatedAt),
        ),
      )
      .limit(1);
    if (!current) {
      const [last] = await executor
        .select()
        .from(identityOneTimeCodes)
        .where(byAccount)
        .orderBy(desc(identityOneTimeCodes.createdAt), desc(identityOneTimeCodes.id))
        .limit(1);
      throw last && !last.consumedAt && last.attempts >= CODE_MAX_ATTEMPTS
        ? problem('CODE_ATTEMPTS_EXCEEDED')
        : problem('CODE_EXPIRED');
    }
    if (new Date(current.expiresAt) <= now) throw problem('CODE_EXPIRED');

    if (sameHex(current.codeHash, hashCode(this.config.values.AUTH_SECRET, code))) {
      const consumed = await executor
        .update(identityOneTimeCodes)
        .set({ consumedAt: now.toISOString() })
        .where(
          and(eq(identityOneTimeCodes.id, current.id), isNull(identityOneTimeCodes.consumedAt)),
        )
        .returning({ id: identityOneTimeCodes.id });
      if (consumed.length === 0) throw problem('CODE_EXPIRED');
      return;
    }

    const attempts = current.attempts + 1;
    const exhausted = attempts >= CODE_MAX_ATTEMPTS;
    await executor
      .update(identityOneTimeCodes)
      .set({ attempts, ...(exhausted ? { invalidatedAt: now.toISOString() } : {}) })
      .where(eq(identityOneTimeCodes.id, current.id));
    if (exhausted) throw problem('CODE_ATTEMPTS_EXCEEDED');
    throw problem('CODE_INVALID', { attemptsLeft: CODE_MAX_ATTEMPTS - attempts });
  }
}
