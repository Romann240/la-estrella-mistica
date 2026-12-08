import { DATABASE, type Database } from '@estrella/api/db';
import {
  adminLoginCodeEmail,
  AppConfig,
  AuditService,
  Clock,
  EmailSender,
  problem,
} from '@estrella/api/platform';
import type { AdminMe, TotpConfirmResult, TotpSetup } from '@estrella/contracts';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, count, eq, isNull } from 'drizzle-orm';
import { identityRecoveryCodes } from '../schema';
import { AccountsService, type Account } from './accounts.service';
import type { Challenge, ChallengeStep } from './admin-challenge';
import { CodesService } from './codes.service';
import { generateRecoveryCode, hashCode, normalizeRecoveryCode } from './crypto';
import { CODE_TTL_MINUTES } from './limits';
import { RateLimiter } from './rate-limiter.service';
import { SessionsService } from './sessions.service';
import { TotpService } from './totp.service';

export interface RequestMeta {
  ip: string | null;
  userAgent: string | null;
}

const RECOVERY_CODES = 10;

/** Ingreso del admin: código por email y después TOTP o un código de recuperación (flujo 8, R-AUTH-04). */
@Injectable()
export class AdminAuthService {
  private readonly logger = new Logger('AdminAuth');

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly accounts: AccountsService,
    private readonly codes: CodesService,
    private readonly sessions: SessionsService,
    private readonly totp: TotpService,
    private readonly limiter: RateLimiter,
    private readonly emails: EmailSender,
    private readonly audit: AuditService,
    private readonly config: AppConfig,
    private readonly clock: Clock,
  ) {}

  /** Responde igual exista o no la cuenta (D11): el límite se aplica por email e IP en los dos casos. */
  async requestCode(email: string, meta: RequestMeta): Promise<void> {
    const key = { subject: email.toLowerCase(), ip: meta.ip };
    await this.limiter.check('admin_code_request', key);
    await this.limiter.record('admin_code_request', key, true);
    const admin = await this.accounts.findActiveAdmin(email);
    if (!admin) return;
    const code = await this.codes.issue(admin.id, 'admin_login');
    // Sin esperar el envío: el tiempo de respuesta no revela si la cuenta existe.
    void this.emails
      .send(adminLoginCodeEmail(admin.email, code, CODE_TTL_MINUTES))
      .catch((error: unknown) =>
        this.logger.error(`No se pudo mandar el código del admin: ${String(error)}`),
      );
  }

  /** Valida el código y dice qué sigue: alta del TOTP o segundo factor. */
  async verifyCode(
    email: string,
    code: string,
    meta: RequestMeta,
  ): Promise<{ accountId: string; next: ChallengeStep }> {
    const key = { subject: email.toLowerCase(), ip: meta.ip };
    await this.limiter.check('admin_code', key);
    const admin = await this.accounts.findActiveAdmin(email);
    try {
      if (!admin) throw problem('CODE_EXPIRED');
      await this.codes.verify(admin.id, 'admin_login', code);
    } catch (error) {
      await this.limiter.record('admin_code', key, false);
      throw error;
    }
    await this.limiter.record('admin_code', key, true);
    return { accountId: admin.id, next: admin.totpEnabledAt ? 'second_factor' : 'totp_setup' };
  }

  private async adminFor(challenge: Challenge | null): Promise<Account> {
    const admin = challenge ? await this.accounts.findById(challenge.accountId) : null;
    if (!admin || admin.kind !== 'admin' || admin.disabledAt || admin.deletedAt)
      throw problem('UNAUTHENTICATED');
    return admin;
  }

  /** Secreto TOTP nuevo, pendiente hasta que se confirme con el primer código. */
  async totpSetup(challenge: Challenge | null): Promise<TotpSetup> {
    const admin = await this.adminFor(challenge);
    if (admin.totpEnabledAt) throw problem('TOTP_ALREADY_ENABLED');
    const generated = this.totp.generate(admin.email);
    await this.accounts.setTotp(admin.id, generated.encrypted, null);
    return { otpauthUri: generated.otpauthUri, secret: generated.secret };
  }

  private async checkTotp(admin: Account, code: string, meta: RequestMeta): Promise<void> {
    const key = { subject: admin.id, ip: meta.ip };
    await this.limiter.check('admin_second_factor', key);
    const valid = admin.totpSecretEnc
      ? this.totp.verify(admin.email, admin.totpSecretEnc, code)
      : false;
    await this.limiter.record('admin_second_factor', key, valid);
    if (!valid) throw problem('TOTP_INVALID');
  }

  /** Activa el TOTP con el primer código, genera los 10 códigos de recuperación y abre la sesión. */
  async totpConfirm(
    challenge: Challenge | null,
    code: string,
    meta: RequestMeta,
  ): Promise<{ result: TotpConfirmResult; session: { token: string; expiresAt: Date } }> {
    const admin = await this.adminFor(challenge);
    if (admin.totpEnabledAt || !admin.totpSecretEnc) throw problem('TOTP_INVALID');
    await this.checkTotp(admin, code, meta);
    const recoveryCodes = Array.from({ length: RECOVERY_CODES }, () => generateRecoveryCode());
    const now = this.clock.now().toISOString();
    const session = await this.db.transaction(async (tx) => {
      await this.accounts.setTotp(admin.id, admin.totpSecretEnc, now, tx);
      await tx.delete(identityRecoveryCodes).where(eq(identityRecoveryCodes.accountId, admin.id));
      await tx.insert(identityRecoveryCodes).values(
        recoveryCodes.map((recovery) => ({
          accountId: admin.id,
          codeHash: hashCode(this.config.values.AUTH_SECRET, normalizeRecoveryCode(recovery)),
          createdAt: now,
        })),
      );
      await this.audit.record(
        {
          actor: { type: 'admin', accountId: admin.id },
          action: 'totp_enabled',
          entityType: 'admin',
          entityId: admin.id,
        },
        tx,
      );
      return this.sessions.create(admin.id, 'admin', meta, tx);
    });
    return { result: { admin: await this.me(admin.id), recoveryCodes }, session };
  }

  /** Segundo factor con el código de la app. */
  async totpVerify(challenge: Challenge | null, code: string, meta: RequestMeta) {
    const admin = await this.adminFor(challenge);
    if (!admin.totpEnabledAt) throw problem('TOTP_SETUP_REQUIRED');
    await this.checkTotp(admin, code, meta);
    return {
      me: await this.me(admin.id),
      session: await this.sessions.create(admin.id, 'admin', meta),
    };
  }

  /** Segundo factor con un código de recuperación: sirve una sola vez. */
  async recovery(challenge: Challenge | null, code: string, meta: RequestMeta) {
    const admin = await this.adminFor(challenge);
    const key = { subject: admin.id, ip: meta.ip };
    await this.limiter.check('admin_second_factor', key);
    const used = admin.totpEnabledAt
      ? await this.db
          .update(identityRecoveryCodes)
          .set({ usedAt: this.clock.now().toISOString() })
          .where(
            and(
              eq(identityRecoveryCodes.accountId, admin.id),
              eq(
                identityRecoveryCodes.codeHash,
                hashCode(this.config.values.AUTH_SECRET, normalizeRecoveryCode(code)),
              ),
              isNull(identityRecoveryCodes.usedAt),
            ),
          )
          .returning({ id: identityRecoveryCodes.id })
      : [];
    await this.limiter.record('admin_second_factor', key, used.length > 0);
    if (used.length === 0) throw problem('RECOVERY_CODE_INVALID');
    return {
      me: await this.me(admin.id),
      session: await this.sessions.create(admin.id, 'admin', meta),
    };
  }

  async me(accountId: string): Promise<AdminMe> {
    const admin = await this.accounts.findById(accountId);
    if (!admin) throw problem('UNAUTHENTICATED');
    const [left] = await this.db
      .select({ value: count() })
      .from(identityRecoveryCodes)
      .where(
        and(eq(identityRecoveryCodes.accountId, accountId), isNull(identityRecoveryCodes.usedAt)),
      );
    return {
      id: admin.id,
      email: admin.email,
      totpEnabled: admin.totpEnabledAt !== null,
      recoveryCodesLeft: left?.value ?? 0,
    };
  }

  /**
   * `pnpm api:admin reset-totp <email>` (R-AUTH-04): borra el TOTP y los códigos de recuperación
   * y cierra las sesiones. El próximo ingreso pide configurar el TOTP de nuevo. Queda en la auditoría.
   */
  async resetTotp(email: string): Promise<boolean> {
    const admin = await this.accounts.findByEmail('admin', email);
    if (!admin) return false;
    await this.db.transaction(async (tx) => {
      await this.accounts.setTotp(admin.id, null, null, tx);
      await tx.delete(identityRecoveryCodes).where(eq(identityRecoveryCodes.accountId, admin.id));
      await this.sessions.revokeAll(admin.id, tx);
      await this.audit.record(
        {
          actor: { type: 'system', accountId: null },
          action: 'totp_reset',
          entityType: 'admin',
          entityId: admin.id,
        },
        tx,
      );
    });
    return true;
  }

  /** `pnpm api:admin create <email>`: alta idempotente de un admin. */
  async createAdmin(email: string): Promise<'created' | 'existing'> {
    if (await this.accounts.findByEmail('admin', email)) return 'existing';
    await this.db.transaction(async (tx) => {
      const admin = await this.accounts.createAdmin(email, tx);
      await this.audit.record(
        {
          actor: { type: 'system', accountId: null },
          action: 'created',
          entityType: 'admin',
          entityId: admin.id,
          after: { email: admin.email },
        },
        tx,
      );
    });
    return 'created';
  }
}
