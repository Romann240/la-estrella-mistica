import { DATABASE, type Database } from '@estrella/api/db';
import {
  AccountsService,
  CODE_TTL_MINUTES,
  CodesService,
  PasswordHasher,
  RateLimiter,
  RESEND_CODE_SECONDS,
  SessionsService,
} from '@estrella/api/identity';
import {
  Clock,
  EmailSender,
  emailVerificationEmail,
  type EmailMessage,
  passwordResetEmail,
  problem,
} from '@estrella/api/platform';
import type { Me, RegisterCustomerBody } from '@estrella/contracts';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { CustomersService } from './customers.service';

export interface RequestMeta {
  ip: string | null;
  userAgent: string | null;
}

export interface OpenedSession {
  me: Me;
  session: { token: string; expiresAt: Date };
}

/**
 * Acceso del cliente (D12 del 04, flujo 1): registro dentro del checkout, verificación del
 * email, ingreso y recuperación de la contraseña. Usa la API pública de identity.
 */
@Injectable()
export class CustomerAuthService {
  private readonly logger = new Logger('CustomerAuth');

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly accounts: AccountsService,
    private readonly sessions: SessionsService,
    private readonly codes: CodesService,
    private readonly hasher: PasswordHasher,
    private readonly limiter: RateLimiter,
    private readonly customers: CustomersService,
    private readonly emails: EmailSender,
    private readonly clock: Clock,
  ) {}

  /** Envío sin esperar: un SMTP lento no frena la respuesta (y se puede reenviar el código). */
  private sendLater(message: EmailMessage): void {
    void this.emails
      .send(message)
      .catch((error: unknown) => this.logger.error(`No se pudo mandar el email: ${String(error)}`));
  }

  private async sendVerificationCode(accountId: string, email: string): Promise<void> {
    const code = await this.codes.issue(accountId, 'email_verification');
    const me = await this.customers.me(accountId);
    this.sendLater(emailVerificationEmail(email, me.fullName, code, CODE_TTL_MINUTES));
  }

  async register(body: RegisterCustomerBody, meta: RequestMeta): Promise<OpenedSession> {
    // R-AUTH-08: el registro también suma intentos por IP (EMAIL_ALREADY_REGISTERED revela cuentas).
    const ipKey = { subject: `ip:${meta.ip ?? 'desconocida'}`, ip: meta.ip };
    await this.limiter.check('customer_login', ipKey);
    if (await this.accounts.findByEmail('customer', body.email)) {
      await this.limiter.record('customer_login', ipKey, false);
      throw problem('EMAIL_ALREADY_REGISTERED');
    }
    const passwordHash = await this.hasher.hash(body.password);
    const { accountId, session } = await this.db.transaction(async (tx) => {
      const account = await this.accounts.createCustomer(body.email, passwordHash, tx);
      await this.customers.createProfile(account.id, body, tx);
      return {
        accountId: account.id,
        session: await this.sessions.create(account.id, 'customer', meta, tx),
      };
    });
    await this.sendVerificationCode(accountId, body.email.trim());
    return { me: await this.customers.me(accountId), session };
  }

  async verifyEmail(accountId: string, code: string, meta: RequestMeta): Promise<Me> {
    const me = await this.customers.me(accountId);
    if (me.emailVerified) return me;
    const key = { subject: accountId, ip: meta.ip };
    await this.limiter.check('customer_code', key);
    try {
      await this.codes.verify(accountId, 'email_verification', code);
    } catch (error) {
      await this.limiter.record('customer_code', key, false);
      throw error;
    }
    await this.accounts.markEmailVerified(accountId);
    return this.customers.me(accountId);
  }

  /** Reenvía el código, con 60 segundos entre envíos (D12 del 04). */
  async resendCode(accountId: string): Promise<void> {
    const me = await this.customers.me(accountId);
    if (me.emailVerified) return;
    await this.ensureResendWindow(accountId);
    await this.sendVerificationCode(accountId, me.email);
  }

  private async ensureResendWindow(accountId: string): Promise<void> {
    const last = await this.codes.lastIssuedAt(accountId, 'email_verification');
    if (!last) return;
    const waitMs = last.getTime() + RESEND_CODE_SECONDS * 1000 - this.clock.now().getTime();
    if (waitMs > 0) throw problem('RATE_LIMITED', { retryAfterSeconds: Math.ceil(waitMs / 1000) });
  }

  /** No revela si el email existe (D12): mismo error y mismo costo de argon2 en los dos casos. */
  async login(email: string, password: string, meta: RequestMeta): Promise<OpenedSession> {
    const key = { subject: email.toLowerCase(), ip: meta.ip };
    await this.limiter.check('customer_login', key);
    const account = await this.accounts.findByEmail('customer', email);
    const valid = await this.hasher.verify(account?.passwordHash ?? null, password);
    if (!account || !valid) {
      await this.limiter.record('customer_login', key, false);
      throw problem('INVALID_CREDENTIALS');
    }
    await this.limiter.record('customer_login', key, true);
    const session = await this.sessions.create(account.id, 'customer', meta);
    // Flujo 1: si todavía no verificó el email, le llega un código nuevo (respetando la espera).
    if (!account.emailVerifiedAt) {
      await this.ensureResendWindow(account.id)
        .then(() => this.sendVerificationCode(account.id, account.email))
        .catch(() => undefined);
    }
    return { me: await this.customers.me(account.id), session };
  }

  /** Responde siempre igual, exista o no la cuenta (R-AUTH-10). */
  async forgotPassword(email: string, meta: RequestMeta): Promise<void> {
    const key = { subject: email.toLowerCase(), ip: meta.ip };
    await this.limiter.check('password_reset_request', key);
    await this.limiter.record('password_reset_request', key, true);
    const account = await this.accounts.findByEmail('customer', email);
    if (!account) return;
    const code = await this.codes.issue(account.id, 'password_reset');
    this.sendLater(passwordResetEmail(account.email, code, CODE_TTL_MINUTES));
  }

  /** Cambia la contraseña y cierra todas las sesiones del cliente (R-AUTH-10). */
  async resetPassword(
    email: string,
    code: string,
    password: string,
    meta: RequestMeta,
  ): Promise<void> {
    const key = { subject: email.toLowerCase(), ip: meta.ip };
    await this.limiter.check('customer_code', key);
    const account = await this.accounts.findByEmail('customer', email);
    try {
      if (!account) throw problem('CODE_EXPIRED');
      await this.codes.verify(account.id, 'password_reset', code);
    } catch (error) {
      await this.limiter.record('customer_code', key, false);
      throw error;
    }
    const passwordHash = await this.hasher.hash(password);
    await this.db.transaction(async (tx) => {
      await this.accounts.setPassword(account.id, passwordHash, tx);
      // El código llegó a su casilla: el email queda verificado.
      await this.accounts.markEmailVerified(account.id, tx);
      await this.sessions.revokeAll(account.id, tx);
    });
  }
}
