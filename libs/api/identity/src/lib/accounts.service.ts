import { DATABASE, type Database, type Executor } from '@estrella/api/db';
import { Clock } from '@estrella/api/platform';
import type { AccountKind } from '@estrella/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { identityAccounts } from '../schema';

export type Account = typeof identityAccounts.$inferSelect;

/** Cuentas de admins y clientes (ADR 0007). El email se compara en minúsculas (R-AUTH-09). */
@Injectable()
export class AccountsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly clock: Clock,
  ) {}

  /** La cuenta activa (no dada de baja) de ese tipo con ese email. */
  async findByEmail(
    kind: AccountKind,
    email: string,
    executor: Executor = this.db,
  ): Promise<Account | null> {
    const [account] = await executor
      .select()
      .from(identityAccounts)
      .where(
        and(
          eq(identityAccounts.kind, kind),
          sql`lower(${identityAccounts.email}) = lower(${email})`,
          isNull(identityAccounts.deletedAt),
        ),
      )
      .limit(1);
    return account ?? null;
  }

  async findById(id: string, executor: Executor = this.db): Promise<Account | null> {
    const [account] = await executor
      .select()
      .from(identityAccounts)
      .where(eq(identityAccounts.id, id))
      .limit(1);
    return account ?? null;
  }

  /** Admin activo: ni deshabilitado ni dado de baja. */
  async findActiveAdmin(email: string): Promise<Account | null> {
    const account = await this.findByEmail('admin', email);
    return account && !account.disabledAt ? account : null;
  }

  async createCustomer(
    email: string,
    passwordHash: string,
    executor: Executor = this.db,
  ): Promise<Account> {
    const now = this.clock.now().toISOString();
    const [account] = await executor
      .insert(identityAccounts)
      .values({
        kind: 'customer',
        email: email.trim(),
        passwordHash,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return account!;
  }

  /** Alta de un admin (CLI y seed): sin contraseña y con el email ya verificado. */
  async createAdmin(email: string, executor: Executor = this.db): Promise<Account> {
    const now = this.clock.now().toISOString();
    const [account] = await executor
      .insert(identityAccounts)
      .values({
        kind: 'admin',
        email: email.trim(),
        emailVerifiedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return account!;
  }

  async markEmailVerified(id: string, executor: Executor = this.db): Promise<void> {
    const now = this.clock.now().toISOString();
    await executor
      .update(identityAccounts)
      .set({ emailVerifiedAt: now, updatedAt: now })
      .where(and(eq(identityAccounts.id, id), isNull(identityAccounts.emailVerifiedAt)));
  }

  async setPassword(id: string, passwordHash: string, executor: Executor = this.db): Promise<void> {
    await executor
      .update(identityAccounts)
      .set({ passwordHash, updatedAt: this.clock.now().toISOString() })
      .where(eq(identityAccounts.id, id));
  }

  async setTotp(
    id: string,
    totpSecretEnc: Buffer | null,
    totpEnabledAt: string | null,
    executor: Executor = this.db,
  ) {
    await executor
      .update(identityAccounts)
      .set({ totpSecretEnc, totpEnabledAt, updatedAt: this.clock.now().toISOString() })
      .where(eq(identityAccounts.id, id));
  }

  /**
   * Baja del cliente (R-CUST-04): borra la contraseña y el email (lo reemplaza por uno
   * anónimo) y marca la cuenta como dada de baja. El email queda libre para una cuenta nueva.
   */
  async deleteCustomer(id: string, executor: Executor = this.db): Promise<void> {
    const now = this.clock.now().toISOString();
    await executor
      .update(identityAccounts)
      .set({
        email: `baja-${id}@anonimo.invalid`,
        passwordHash: null,
        deletedAt: now,
        updatedAt: now,
      })
      .where(and(eq(identityAccounts.id, id), eq(identityAccounts.kind, 'customer')));
  }
}
