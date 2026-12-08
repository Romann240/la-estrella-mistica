import { DATABASE, type Database, type Executor } from '@estrella/api/db';
import { AccountsService, SessionsService } from '@estrella/api/identity';
import { Clock, problem } from '@estrella/api/platform';
import type {
  Address,
  AddressInput,
  CreateAddressBody,
  Me,
  UpdateAddressBody,
} from '@estrella/contracts';
import { Inject, Injectable, Optional } from '@nestjs/common';
import { and, asc, desc, eq, ne } from 'drizzle-orm';
import { customersAddresses, customersCustomers, customersFavorites } from '../schema';
import { AccountDeletionGuard } from './account-deletion';
import { normalizeArgentinePhone } from './phone';

type AddressRow = typeof customersAddresses.$inferSelect;

function toAddress(row: AddressRow): Address {
  return {
    id: row.id,
    recipientName: row.recipientName,
    street: row.street,
    streetNumber: row.streetNumber,
    unit: row.unit,
    city: row.city,
    provinceCode: row.provinceCode as Address['provinceCode'],
    postalCode: row.postalCode,
    notes: row.notes,
    isDefault: row.isDefault,
  };
}

/** Perfil, direcciones y baja del cliente (D13 del 04, R-CUST-02 y R-CUST-04). */
@Injectable()
export class CustomersService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly accounts: AccountsService,
    private readonly sessions: SessionsService,
    private readonly clock: Clock,
    @Optional() private readonly deletionGuard?: AccountDeletionGuard,
  ) {}

  /** Alta del perfil, en la misma transacción que la cuenta (mismo id). */
  async createProfile(
    accountId: string,
    data: { fullName: string; phone: string; address?: AddressInput },
    executor: Executor,
  ): Promise<void> {
    const now = this.clock.now().toISOString();
    await executor.insert(customersCustomers).values({
      accountId,
      fullName: data.fullName.trim(),
      phone: normalizeArgentinePhone(data.phone),
      createdAt: now,
      updatedAt: now,
    });
    if (data.address)
      await this.insertAddress(accountId, { ...data.address, isDefault: true }, executor);
  }

  async me(accountId: string): Promise<Me> {
    const account = await this.accounts.findById(accountId);
    const [profile] = await this.db
      .select()
      .from(customersCustomers)
      .where(eq(customersCustomers.accountId, accountId))
      .limit(1);
    if (!account || !profile || account.deletedAt) throw problem('UNAUTHENTICATED');
    const [defaultAddress] = await this.db
      .select()
      .from(customersAddresses)
      .where(
        and(eq(customersAddresses.customerId, accountId), eq(customersAddresses.isDefault, true)),
      )
      .limit(1);
    return {
      id: account.id,
      email: account.email,
      emailVerified: account.emailVerifiedAt !== null,
      fullName: profile.fullName,
      phone: profile.phone,
      defaultAddress: defaultAddress ? toAddress(defaultAddress) : null,
      createdAt: new Date(account.createdAt).toISOString(),
    };
  }

  async updateMe(accountId: string, changes: { fullName?: string; phone?: string }): Promise<Me> {
    const set: Partial<typeof customersCustomers.$inferInsert> = {};
    if (changes.fullName !== undefined) set.fullName = changes.fullName.trim();
    if (changes.phone !== undefined) set.phone = normalizeArgentinePhone(changes.phone);
    if (Object.keys(set).length) {
      await this.db
        .update(customersCustomers)
        .set({ ...set, updatedAt: this.clock.now().toISOString() })
        .where(eq(customersCustomers.accountId, accountId));
    }
    return this.me(accountId);
  }

  // --- Direcciones -----------------------------------------------------------------------

  async listAddresses(customerId: string): Promise<Address[]> {
    const rows = await this.db
      .select()
      .from(customersAddresses)
      .where(eq(customersAddresses.customerId, customerId))
      .orderBy(desc(customersAddresses.isDefault), asc(customersAddresses.createdAt));
    return rows.map(toAddress);
  }

  private async insertAddress(
    customerId: string,
    input: AddressInput & { isDefault?: boolean },
    executor: Executor,
  ): Promise<Address> {
    const now = this.clock.now().toISOString();
    const existing = await executor
      .select({ id: customersAddresses.id })
      .from(customersAddresses)
      .where(eq(customersAddresses.customerId, customerId))
      .limit(1);
    // La primera dirección es la principal aunque no lo pidan.
    const isDefault = input.isDefault === true || existing.length === 0;
    if (isDefault) await this.clearDefault(customerId, executor);
    const [row] = await executor
      .insert(customersAddresses)
      .values({
        customerId,
        recipientName: input.recipientName,
        street: input.street,
        streetNumber: input.streetNumber,
        unit: input.unit ?? null,
        city: input.city,
        provinceCode: input.provinceCode,
        postalCode: input.postalCode,
        notes: input.notes ?? null,
        isDefault,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return toAddress(row!);
  }

  private async clearDefault(
    customerId: string,
    executor: Executor,
    exceptId?: string,
  ): Promise<void> {
    await executor
      .update(customersAddresses)
      .set({ isDefault: false })
      .where(
        and(
          eq(customersAddresses.customerId, customerId),
          eq(customersAddresses.isDefault, true),
          exceptId ? ne(customersAddresses.id, exceptId) : undefined,
        ),
      );
  }

  createAddress(customerId: string, input: CreateAddressBody): Promise<Address> {
    return this.db.transaction((tx) =>
      this.insertAddress(customerId, input as AddressInput & { isDefault?: boolean }, tx),
    );
  }

  async updateAddress(
    customerId: string,
    id: string,
    changes: UpdateAddressBody,
  ): Promise<Address> {
    return this.db.transaction(async (tx) => {
      if (changes.isDefault === true) await this.clearDefault(customerId, tx, id);
      const [row] = await tx
        .update(customersAddresses)
        .set({ ...changes, updatedAt: this.clock.now().toISOString() })
        .where(and(eq(customersAddresses.id, id), eq(customersAddresses.customerId, customerId)))
        .returning();
      if (!row) throw problem('NOT_FOUND');
      return toAddress(row);
    });
  }

  async deleteAddress(customerId: string, id: string): Promise<void> {
    const deleted = await this.db
      .delete(customersAddresses)
      .where(and(eq(customersAddresses.id, id), eq(customersAddresses.customerId, customerId)))
      .returning({ id: customersAddresses.id });
    if (deleted.length === 0) throw problem('NOT_FOUND');
  }

  // --- Baja ------------------------------------------------------------------------------

  /**
   * Baja de la cuenta (R-CUST-04): borra credenciales, direcciones y favoritos, cierra las
   * sesiones y anonimiza el perfil. Los pedidos conservan su copia de datos (obligación
   * contable: A VALIDAR con el contador). Con pedidos en curso: `ACCOUNT_DELETION_BLOCKED`.
   */
  async deleteAccount(customerId: string): Promise<void> {
    if (await this.deletionGuard?.hasOrdersInProgress(customerId))
      throw problem('ACCOUNT_DELETION_BLOCKED');
    const now = this.clock.now().toISOString();
    await this.db.transaction(async (tx) => {
      await tx.delete(customersAddresses).where(eq(customersAddresses.customerId, customerId));
      await tx.delete(customersFavorites).where(eq(customersFavorites.customerId, customerId));
      await tx
        .update(customersCustomers)
        .set({ fullName: 'Cliente dado de baja', phone: '', anonymizedAt: now, updatedAt: now })
        .where(eq(customersCustomers.accountId, customerId));
      await this.accounts.deleteCustomer(customerId, tx);
      await this.sessions.revokeAll(customerId, tx);
    });
  }
}
